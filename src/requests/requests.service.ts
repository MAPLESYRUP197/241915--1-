import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CategoriesService } from '../categories/categories.service';
import { AuthUser } from '../common/current-user.decorator';
import { isEmptyUpdate } from '../common/helpers';
import { trace } from '../common/trace';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { RequestRecord, RequestStatus, Role } from '../storage/types';
import { UsersService } from '../users/users.service';
import { AssignDto } from './dto/assign.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { FeedbackDto } from './dto/feedback.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenDto } from './dto/reopen.dto';
import { ResolveDto } from './dto/resolve.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

const MAX_ACTIVE_REQUESTS = 5; // per requester
const MAX_TECHNICIAN_JOBS = 3; // ASSIGNED + IN_PROGRESS per technician

// IMPORTANT (concurrency): none of the methods below use "await". Node runs
// one piece of JavaScript at a time, so every "check then change" block runs
// from start to end without another request getting in between.
// Each method first does ALL its checks and only then changes data, so a
// rejected action changes nothing (no status change, no history row).
@Injectable()
export class RequestsService {
  constructor(
    @Inject(FIXFLOW_STORE) private store: FixflowStore,
    private usersService: UsersService,
    private categoriesService: CategoriesService,
  ) {}

  // ---------- create / list / details / edit / cancel ----------

  create(user: AuthUser, dto: CreateRequestDto) {
    trace('Service: RequestsService.create');
    this.assertCategoryUsable(dto.categoryId);
    if (this.countActive(user.id) >= MAX_ACTIVE_REQUESTS) {
      throw new ConflictException('You already have 5 active requests');
    }

    const now = new Date().toISOString();
    const request: RequestRecord = {
      id: this.store.nextId('request'),
      title: dto.title,
      description: dto.description,
      categoryId: dto.categoryId,
      building: dto.building,
      room: dto.room,
      priority: dto.priority,
      status: RequestStatus.OPEN,
      requesterId: user.id, // from the token, never from the body
      assignedTechnicianId: null,
      resolutionNote: null,
      resolvedByTechnicianId: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.requests.push(request);
    this.addHistory(request, null, RequestStatus.OPEN, user.id, null); // creation event
    return request;
  }

  list(user: AuthUser, query: ListRequestsQueryDto) {
    // 1) scope by role first, so totals only count records the user may see
    let items = this.store.requests.filter((r) => this.canView(user, r));

    // 2) filters (all of them apply together)
    if (query.search) {
      const text = query.search.toLowerCase();
      items = items.filter((r) => r.title.toLowerCase().includes(text));
    }
    if (query.categoryId !== undefined) items = items.filter((r) => r.categoryId === query.categoryId);
    if (query.status) items = items.filter((r) => r.status === query.status);
    if (query.priority) items = items.filter((r) => r.priority === query.priority);

    // 3) newest first, id as tie-breaker
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);

    // 4) totals, then the page
    const totalItems = items.length;
    const start = (query.page - 1) * query.limit;
    return {
      items: items.slice(start, start + query.limit),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  findOne(user: AuthUser, id: number) {
    const request = this.getOr404(id);
    if (!this.canView(user, request)) {
      throw new ForbiddenException('You are not allowed to see this request');
    }

    const technician = request.assignedTechnicianId
      ? this.usersService.findById(request.assignedTechnicianId)
      : undefined;
    const history = this.store.history
      .filter((h) => h.requestId === request.id)
      .sort((a, b) => a.id - b.id); // oldest first
    return {
      ...request,
      assignment: technician
        ? { technicianId: technician.id, technicianName: technician.fullName }
        : null,
      history,
    };
  }

  update(user: AuthUser, id: number, dto: UpdateRequestDto) {
    const request = this.getOr404(id);
    this.assertOwner(user, request);
    if (isEmptyUpdate(dto)) throw new BadRequestException('Send at least one field to update');
    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only OPEN requests can be edited');
    }
    if (dto.categoryId !== undefined) this.assertCategoryUsable(dto.categoryId);

    // only whitelisted fields can be in dto, so owner/status/history are safe
    Object.assign(request, dto);
    request.updatedAt = new Date().toISOString();
    return request;
  }

  cancel(user: AuthUser, id: number) {
    const request = this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.OPEN, 'Only OPEN requests can be cancelled');
    this.changeStatus(request, RequestStatus.CANCELLED, user.id, null);
    return request;
  }

  // ---------- dispatcher ----------

  assign(user: AuthUser, id: number, dto: AssignDto) {
    const request = this.getOr404(id);
    this.assertStatus(request, RequestStatus.OPEN, 'Only OPEN requests can be assigned');

    const technician = this.usersService.findById(dto.technicianId);
    if (!technician || technician.role !== Role.TECHNICIAN) {
      throw new NotFoundException('Technician not found');
    }
    if (!technician.categoryIds.includes(request.categoryId)) {
      throw new BadRequestException('This technician does not support the request category');
    }
    if (this.countWorkload(technician.id) >= MAX_TECHNICIAN_JOBS) {
      throw new ConflictException('This technician already has 3 active jobs');
    }

    request.assignedTechnicianId = technician.id;
    this.changeStatus(request, RequestStatus.ASSIGNED, user.id, null);
    return request;
  }

  // ---------- technician ----------

  start(user: AuthUser, id: number) {
    const request = this.getOr404(id);
    this.assertAssignedTo(user, request);
    this.assertStatus(request, RequestStatus.ASSIGNED, 'Only ASSIGNED requests can be started');
    this.changeStatus(request, RequestStatus.IN_PROGRESS, user.id, null);
    return request;
  }

  resolve(user: AuthUser, id: number, dto: ResolveDto) {
    const request = this.getOr404(id);
    this.assertAssignedTo(user, request);
    this.assertStatus(request, RequestStatus.IN_PROGRESS, 'Only IN_PROGRESS requests can be resolved');

    request.resolutionNote = dto.resolutionNote;
    request.resolvedByTechnicianId = user.id; // used later to attribute feedback
    this.changeStatus(request, RequestStatus.RESOLVED, user.id, dto.resolutionNote);
    return request;
  }

  // ---------- requester (owner) ----------

  close(user: AuthUser, id: number) {
    const request = this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.RESOLVED, 'Only RESOLVED requests can be closed');
    this.changeStatus(request, RequestStatus.CLOSED, user.id, null);
    return request;
  }

  reopen(user: AuthUser, id: number, dto: ReopenDto) {
    const request = this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.RESOLVED, 'Only RESOLVED requests can be reopened');
    // A RESOLVED request still counts as active, so an owner who already has
    // 5 active requests cannot reopen.
    if (this.countActive(user.id) >= MAX_ACTIVE_REQUESTS) {
      throw new ConflictException('You already have 5 active requests');
    }

    request.assignedTechnicianId = null; // assignment is cleared
    request.resolutionNote = null;
    request.resolvedByTechnicianId = null;
    this.changeStatus(request, RequestStatus.OPEN, user.id, dto.reason);
    return request;
  }

  addFeedback(user: AuthUser, id: number, dto: FeedbackDto) {
    const request = this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.CLOSED, 'Feedback is only allowed for CLOSED requests');
    if (this.store.feedback.some((f) => f.requestId === request.id)) {
      throw new ConflictException('Feedback was already submitted for this request');
    }

    const feedback = {
      id: this.store.nextId('feedback'),
      requestId: request.id,
      userId: user.id,
      technicianId: request.resolvedByTechnicianId, // the technician who did the final repair
      rating: dto.rating,
      comment: dto.comment ?? null,
      createdAt: new Date().toISOString(),
    };
    this.store.feedback.push(feedback);
    return feedback;
  }

  // ---------- small helpers ----------

  private getOr404(id: number) {
    const request = this.store.requests.find((r) => r.id === id);
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  // who may see a request: dispatcher all, requester own, technician assigned
  private canView(user: AuthUser, request: RequestRecord) {
    if (user.role === Role.DISPATCHER) return true;
    if (user.role === Role.REQUESTER) return request.requesterId === user.id;
    return request.assignedTechnicianId === user.id;
  }

  private assertOwner(user: AuthUser, request: RequestRecord) {
    if (request.requesterId !== user.id) {
      throw new ForbiddenException('This request belongs to another user');
    }
  }

  private assertAssignedTo(user: AuthUser, request: RequestRecord) {
    if (request.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('This request is not assigned to you');
    }
  }

  private assertStatus(request: RequestRecord, expected: RequestStatus, message: string) {
    if (request.status !== expected) throw new ConflictException(message);
  }

  private assertCategoryUsable(categoryId: number) {
    const category = this.categoriesService.findById(categoryId);
    if (!category || !category.active) {
      throw new BadRequestException('Category does not exist or is not active');
    }
  }

  private countActive(requesterId: number) {
    return this.store.requests.filter(
      (r) =>
        r.requesterId === requesterId &&
        r.status !== RequestStatus.CLOSED &&
        r.status !== RequestStatus.CANCELLED,
    ).length;
  }

  private countWorkload(technicianId: number) {
    return this.store.requests.filter(
      (r) =>
        r.assignedTechnicianId === technicianId &&
        (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  // the only place where a status is changed: updates the request and writes history
  private changeStatus(request: RequestRecord, newStatus: RequestStatus, actorId: number, note: string | null) {
    const oldStatus = request.status;
    request.status = newStatus;
    request.updatedAt = new Date().toISOString();
    this.addHistory(request, oldStatus, newStatus, actorId, note);
  }

  private addHistory(request: RequestRecord, oldStatus: RequestStatus | null, newStatus: RequestStatus, actorId: number, note: string | null) {
    this.store.history.push({
      id: this.store.nextId('history'),
      requestId: request.id,
      oldStatus,
      newStatus,
      actorId,
      note,
      createdAt: new Date().toISOString(),
    });
  }
}
