import { Inject, Injectable } from '@nestjs/common';
import { AuthUser } from '../common/current-user.decorator';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { RequestRecord, RequestStatus, Role } from '../storage/types';

// Everything here is counted from the stored data each time it is asked for.
@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private store: FixflowStore) {}

  dashboard(user: AuthUser) {
    if (user.role === Role.REQUESTER) {
      const mine = this.store.requests.filter((r) => r.requesterId === user.id);
      return { role: user.role, countsByStatus: this.countByStatus(mine) };
    }

    if (user.role === Role.TECHNICIAN) {
      const assigned = this.store.requests.filter((r) => r.assignedTechnicianId === user.id);
      return {
        role: user.role,
        countsByStatus: this.countByStatus(assigned),
        currentWorkload: this.workload(user.id),
      };
    }

    // dispatcher: whole system
    const categoryCounts = this.store.categories.map((c) => ({
      categoryId: c.id,
      name: c.name,
      count: this.store.requests.filter((r) => r.categoryId === c.id).length,
    }));
    return {
      role: user.role,
      countsByStatus: this.countByStatus(this.store.requests),
      countsByCategory: categoryCounts,
      technicians: this.technicianReport(),
    };
  }

  // workload + feedback count + average rating for every technician
  technicianReport() {
    return this.store.users
      .filter((u) => u.role === Role.TECHNICIAN)
      .map((t) => {
        const ratings = this.store.feedback.filter((f) => f.technicianId === t.id).map((f) => f.rating);
        const sum = ratings.reduce((total, rating) => total + rating, 0);
        return {
          technicianId: t.id,
          fullName: t.fullName,
          currentWorkload: this.workload(t.id),
          feedbackCount: ratings.length,
          averageRating: ratings.length === 0 ? null : Math.round((sum / ratings.length) * 100) / 100,
        };
      });
  }

  private workload(technicianId: number) {
    return this.store.requests.filter(
      (r) =>
        r.assignedTechnicianId === technicianId &&
        (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  // every status is listed, even when its count is 0
  private countByStatus(requests: RequestRecord[]) {
    const counts: Record<string, number> = {};
    for (const status of Object.values(RequestStatus)) counts[status] = 0;
    for (const r of requests) counts[r.status] += 1;
    return counts;
  }
}
