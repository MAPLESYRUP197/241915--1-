import { Injectable } from '@nestjs/common';
import { Prisma, RequestStatus, Role } from '@prisma/client';
import { AuthUser } from '../common/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

const WORKING = [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS];

// Everything here is counted by the database each time it is asked for.
@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async dashboard(user: AuthUser) {
    if (user.role === Role.REQUESTER) {
      return { role: user.role, countsByStatus: await this.countByStatus({ requesterId: user.id }) };
    }

    if (user.role === Role.TECHNICIAN) {
      return {
        role: user.role,
        countsByStatus: await this.countByStatus({ assignedTechnicianId: user.id }),
        currentWorkload: await this.workload(user.id),
      };
    }

    // dispatcher: whole system
    const categories = await this.prisma.category.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true, _count: { select: { requests: true } } },
    });
    return {
      role: user.role,
      countsByStatus: await this.countByStatus({}),
      countsByCategory: categories.map((c) => ({ categoryId: c.id, name: c.name, count: c._count.requests })),
      technicians: await this.technicianReport(),
    };
  }

  // workload + feedback count + average rating for every technician
  async technicianReport() {
    const technicians = await this.prisma.user.findMany({
      where: { role: Role.TECHNICIAN },
      orderBy: { id: 'asc' },
    });

    return Promise.all(
      technicians.map(async (t) => {
        const feedback = await this.prisma.feedback.aggregate({
          where: { technicianId: t.id },
          _count: { _all: true },
          _avg: { rating: true },
        });
        const average = feedback._avg.rating;
        return {
          technicianId: t.id,
          fullName: t.fullName,
          currentWorkload: await this.workload(t.id),
          feedbackCount: feedback._count._all,
          averageRating: average === null ? null : Math.round(average * 100) / 100,
        };
      }),
    );
  }

  private workload(technicianId: number) {
    return this.prisma.serviceRequest.count({
      where: { assignedTechnicianId: technicianId, status: { in: WORKING } },
    });
  }

  // every status is listed, even when its count is 0
  private async countByStatus(where: Prisma.ServiceRequestWhereInput) {
    const rows = await this.prisma.serviceRequest.groupBy({ by: ['status'], where, _count: { _all: true } });
    const counts: Record<string, number> = {};
    for (const status of Object.values(RequestStatus)) counts[status] = 0;
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
  }
}