import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RequestStatus, Role, ServiceRequest } from '@prisma/client';
import { AuthUser } from '../common/current-user.decorator';
import { isEmptyUpdate } from '../common/helpers';
import { isUniqueViolation } from '../common/prisma-errors';
import { trace } from '../common/trace';
import { PrismaService } from '../prisma/prisma.service';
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
const FINISHED = [RequestStatus.CLOSED, RequestStatus.CANCELLED];
const WORKING = [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS];

// "tx" is the database connection of one transaction.
type Db = Prisma.TransactionClient;

// HOW THE RULES STAY SAFE WHEN REQUESTS RACE
// 1. Every change that has to be all-or-nothing runs inside prisma.$transaction().
//    If anything throws, the status change AND its history row are rolled back together.
// 2. A limit (5 active requests, 3 jobs) is "count, then insert". To stop two requests from
//    counting at the same time, the transaction first locks the owner's row
//    (SELECT ... FOR UPDATE). The second request waits there, and then counts the new total.
// 3. A status change only happens if the request still has the status we expect
//    (updateMany with "where status = from"). If someone changed it first, 0 rows
//    change and we answer 409.
@Injectable()
export class RequestsService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
  ) {}

  // ---------- create / list / details / edit / cancel ----------

  create(user: AuthUser, dto: CreateRequestDto) {
    trace('Service: RequestsService.create');
    return this.prisma.$transaction(async (tx) => {
      await this.assertCategoryUsable(tx, dto.categoryId);
      await this.lockUser(tx, user.id);
      if ((await this.countActive(tx, user.id)) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException('You already have 5 active requests');
      }
      return tx.serviceRequest.create({
        data: {
          title: dto.title,
          description: dto.description,
          categoryId: dto.categoryId,
          building: dto.building,
          room: dto.room,
          priority: dto.priority,
          requesterId: user.id, // from the token, never from the body
          history: { create: { oldStatus: null, newStatus: RequestStatus.OPEN, actorId: user.id } }, // creation event
        },
      });
    });
  }

  async list(user: AuthUser, query: ListRequestsQueryDto) {
    // 1) scope by role first, so totals only count records the user may see
    const where: Prisma.ServiceRequestWhereInput = {};
    if (user.role === Role.REQUESTER) where.requesterId = user.id;
    if (user.role === Role.TECHNICIAN) where.assignedTechnicianId = user.id;

    // 2) filters (all of them apply together)
    if (query.search) where.title = { contains: query.search, mode: 'insensitive' };
    if (query.categoryId !== undefined) where.categoryId = query.categoryId;
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;

    // 3) total + one page, newest first with id as tie-breaker
    const [totalItems, items] = await this.prisma.$transaction([
      this.prisma.serviceRequest.count({ where }),
      this.prisma.serviceRequest.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async findOne(user: AuthUser, id: number) {
    const found = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        assignedTechnician: { select: { id: true, fullName: true } },
        history: { orderBy: { id: 'asc' } }, // oldest first
      },
    });
    if (!found) throw new NotFoundException('Request not found');
    if (!this.canView(user, found)) {
      throw new ForbiddenException('You are not allowed to see this request');
    }

    const { assignedTechnician, ...request } = found;
    return {
      ...request,
      assignment: assignedTechnician
        ? { technicianId: assignedTechnician.id, technicianName: assignedTechnician.fullName }
        : null,
    };
  }

  async update(user: AuthUser, id: number, dto: UpdateRequestDto) {
    const request = await this.getOr404(id);
    this.assertOwner(user, request);
    if (isEmptyUpdate(dto)) throw new BadRequestException('Send at least one field to update');
    this.assertStatus(request, RequestStatus.OPEN, 'Only OPEN requests can be edited');
    if (dto.categoryId !== undefined) await this.assertCategoryUsable(this.prisma, dto.categoryId);

    // only whitelisted fields can be in dto; undefined fields are not changed.
    // "status: OPEN" in the where makes sure nobody assigned it in the meantime.
    const changed = await this.prisma.serviceRequest.updateMany({
      where: { id, status: RequestStatus.OPEN },
      data: {
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
      },
    });
    if (changed.count === 0) throw new ConflictException('Only OPEN requests can be edited');
    return this.getOr404(id);
  }

  async cancel(user: AuthUser, id: number) {
    const request = await this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.OPEN, 'Only OPEN requests can be cancelled');
    return this.prisma.$transaction((tx) =>
      this.move(tx, id, RequestStatus.OPEN, RequestStatus.CANCELLED, user.id, null),
    );
  }

  // ---------- dispatcher ----------

  async assign(user: AuthUser, id: number, dto: AssignDto) {
    const request = await this.getOr404(id);
    this.assertStatus(request, RequestStatus.OPEN, 'Only OPEN requests can be assigned');

    const technician = await this.usersService.findTechnician(dto.technicianId);
    if (!technician) throw new NotFoundException('Technician not found');
    if (!technician.supportedCategories.some((c) => c.id === request.categoryId)) {
      throw new BadRequestException('This technician does not support the request category');
    }

    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, technician.id); // one assignment at a time per technician
      const workload = await tx.serviceRequest.count({
        where: { assignedTechnicianId: technician.id, status: { in: WORKING } },
      });
      if (workload >= MAX_TECHNICIAN_JOBS) {
        throw new ConflictException('This technician already has 3 active jobs');
      }
      return this.move(tx, id, RequestStatus.OPEN, RequestStatus.ASSIGNED, user.id, null, {
        assignedTechnicianId: technician.id,
      });
    });
  }

  // ---------- technician ----------

  async start(user: AuthUser, id: number) {
    const request = await this.getOr404(id);
    this.assertAssignedTo(user, request);
    this.assertStatus(request, RequestStatus.ASSIGNED, 'Only ASSIGNED requests can be started');
    return this.prisma.$transaction((tx) =>
      this.move(tx, id, RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS, user.id, null),
    );
  }

  async resolve(user: AuthUser, id: number, dto: ResolveDto) {
    const request = await this.getOr404(id);
    this.assertAssignedTo(user, request);
    this.assertStatus(request, RequestStatus.IN_PROGRESS, 'Only IN_PROGRESS requests can be resolved');
    return this.prisma.$transaction((tx) =>
      this.move(tx, id, RequestStatus.IN_PROGRESS, RequestStatus.RESOLVED, user.id, dto.resolutionNote, {
        resolutionNote: dto.resolutionNote,
        resolvedByTechnicianId: user.id, // used later to attribute feedback
      }),
    );
  }

  // ---------- requester (owner) ----------

  async close(user: AuthUser, id: number) {
    const request = await this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.RESOLVED, 'Only RESOLVED requests can be closed');
    return this.prisma.$transaction((tx) =>
      this.move(tx, id, RequestStatus.RESOLVED, RequestStatus.CLOSED, user.id, null),
    );
  }

  async reopen(user: AuthUser, id: number, dto: ReopenDto) {
    const request = await this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.RESOLVED, 'Only RESOLVED requests can be reopened');

    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, user.id);
      // A RESOLVED request still counts as active, so an owner who already has
      // 5 active requests cannot reopen.
      if ((await this.countActive(tx, user.id)) >= MAX_ACTIVE_REQUESTS) {
        throw new ConflictException('You already have 5 active requests');
      }
      return this.move(tx, id, RequestStatus.RESOLVED, RequestStatus.OPEN, user.id, dto.reason, {
        assignedTechnicianId: null, // assignment is cleared
        resolutionNote: null,
        resolvedByTechnicianId: null,
      });
    });
  }

  async addFeedback(user: AuthUser, id: number, dto: FeedbackDto) {
    const request = await this.getOr404(id);
    this.assertOwner(user, request);
    this.assertStatus(request, RequestStatus.CLOSED, 'Feedback is only allowed for CLOSED requests');

    try {
      return await this.prisma.feedback.create({
        data: {
          requestId: id,
          userId: user.id,
          technicianId: request.resolvedByTechnicianId, // the technician who did the final repair
          rating: dto.rating,
          comment: dto.comment ?? null,
        },
      });
    } catch (error) {
      // requestId is unique in the feedback table: the database blocks a second feedback
      if (isUniqueViolation(error)) {
        throw new ConflictException('Feedback was already submitted for this request');
      }
      throw error;
    }
  }

  // ---------- small helpers ----------

  private async getOr404(id: number) {
    const request = await this.prisma.serviceRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  // who may see a request: dispatcher all, requester own, technician assigned
  private canView(user: AuthUser, request: ServiceRequest) {
    if (user.role === Role.DISPATCHER) return true;
    if (user.role === Role.REQUESTER) return request.requesterId === user.id;
    return request.assignedTechnicianId === user.id;
  }

  private assertOwner(user: AuthUser, request: ServiceRequest) {
    if (request.requesterId !== user.id) {
      throw new ForbiddenException('This request belongs to another user');
    }
  }

  private assertAssignedTo(user: AuthUser, request: ServiceRequest) {
    if (request.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('This request is not assigned to you');
    }
  }

  private assertStatus(request: ServiceRequest, expected: RequestStatus, message: string) {
    if (request.status !== expected) throw new ConflictException(message);
  }

  private async assertCategoryUsable(db: Db, categoryId: number) {
    const category = await db.category.findUnique({ where: { id: categoryId } });
    if (!category || !category.active) {
      throw new BadRequestException('Category does not exist or is not active');
    }
  }

  // Locks one user row until the transaction ends. Other transactions that lock the
  // same user wait here, so their "count, then insert" steps cannot overlap.
  private async lockUser(tx: Db, userId: number) {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  }

  private countActive(db: Db, requesterId: number) {
    return db.serviceRequest.count({
      where: { requesterId, status: { notIn: FINISHED } },
    });
  }

  // The only place where a status changes: it updates the request and writes the history
  // row. Call it inside a transaction so both succeed or both are undone.
  private async move(
    tx: Db,
    id: number,
    from: RequestStatus,
    to: RequestStatus,
    actorId: number,
    note: string | null,
    extra: Prisma.ServiceRequestUncheckedUpdateManyInput = {},
  ) {
    const changed = await tx.serviceRequest.updateMany({
      where: { id, status: from }, // only if nobody changed the status in the meantime
      data: { ...extra, status: to },
    });
    if (changed.count === 0) {
      throw new ConflictException('The request was changed by someone else. Please reload.');
    }
    await tx.statusHistory.create({ data: { requestId: id, oldStatus: from, newStatus: to, actorId, note } });
    return tx.serviceRequest.findUniqueOrThrow({ where: { id } });
  }
}