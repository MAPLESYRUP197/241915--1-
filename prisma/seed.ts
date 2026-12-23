import { Priority, PrismaClient, RequestStatus, Role } from '@prisma/client';
import { hashPasswordSync } from '../src/common/hash';

const prisma = new PrismaClient();
const PASSWORD = 'Password123';

type Step = [RequestStatus | null, RequestStatus, number, string | null];

// turns a list of status changes into history rows
const history = (steps: Step[]) => ({
  create: steps.map(([oldStatus, newStatus, actorId, note]) => ({ oldStatus, newStatus, actorId, note })),
});

async function main() {
  // empty all tables and restart the ids at 1, so the seed can be run again and again
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "feedback", "status_history", "service_requests", "_CategoryToUser", "categories", "users" RESTART IDENTITY CASCADE',
  );

  const passwordHash = hashPasswordSync(PASSWORD);

  // categories (ids 1 to 4)
  const electrical = await prisma.category.create({ data: { name: 'Electrical', description: 'Lights, sockets, projectors and wiring problems' } });
  const plumbing = await prisma.category.create({ data: { name: 'Plumbing', description: 'Leaking pipes, taps, washrooms and drainage' } });
  const itSupport = await prisma.category.create({ data: { name: 'IT Support', description: 'Network, WiFi, computers and lab equipment' } });
  const furniture = await prisma.category.create({ data: { name: 'Furniture', description: 'Broken desks, chairs, boards and cupboards' } });

  // users (ids 1-2 requesters, 3-5 technicians, 6 dispatcher)
  const ali = await prisma.user.create({ data: { fullName: 'Ali Requester', email: 'ali@campus.test', passwordHash, role: Role.REQUESTER } });
  const sara = await prisma.user.create({ data: { fullName: 'Sara Requester', email: 'sara@campus.test', passwordHash, role: Role.REQUESTER } });
  const ahmed = await prisma.user.create({
    data: { fullName: 'Ahmed Technician', email: 'ahmed@campus.test', passwordHash, role: Role.TECHNICIAN, supportedCategories: { connect: [{ id: electrical.id }, { id: itSupport.id }] } },
  });
  const bilal = await prisma.user.create({
    data: { fullName: 'Bilal Technician', email: 'bilal@campus.test', passwordHash, role: Role.TECHNICIAN, supportedCategories: { connect: [{ id: plumbing.id }, { id: furniture.id }] } },
  });
  const usman = await prisma.user.create({
    data: {
      fullName: 'Usman Technician', email: 'usman@campus.test', passwordHash, role: Role.TECHNICIAN,
      supportedCategories: { connect: [{ id: electrical.id }, { id: plumbing.id }, { id: itSupport.id }, { id: furniture.id }] },
    },
  });
  const dina = await prisma.user.create({ data: { fullName: 'Dina Dispatcher', email: 'dina@campus.test', passwordHash, role: Role.DISPATCHER } });

  const { OPEN, ASSIGNED, IN_PROGRESS, RESOLVED } = RequestStatus;

  // four requests in different states, each with its history
  await prisma.serviceRequest.create({
    data: {
      title: 'Projector flickering in lecture hall', description: 'The projector in lecture hall B keeps flickering and turns off.',
      building: 'Block B', room: 'LH-2', priority: Priority.HIGH, status: OPEN,
      categoryId: electrical.id, requesterId: ali.id,
      history: history([[null, OPEN, ali.id, null]]),
    },
  });
  await prisma.serviceRequest.create({
    data: {
      title: 'Leaking pipe near washroom', description: 'Water is leaking from the pipe next to the ground floor washroom.',
      building: 'Block A', room: 'Ground', priority: Priority.MEDIUM, status: ASSIGNED,
      categoryId: plumbing.id, requesterId: sara.id, assignedTechnicianId: usman.id,
      history: history([[null, OPEN, sara.id, null], [OPEN, ASSIGNED, dina.id, null]]),
    },
  });
  await prisma.serviceRequest.create({
    data: {
      title: 'WiFi down in computer lab', description: 'No WiFi signal at all in computer lab 3 since this morning.',
      building: 'Block C', room: 'Lab 3', priority: Priority.HIGH, status: IN_PROGRESS,
      categoryId: itSupport.id, requesterId: ali.id, assignedTechnicianId: ahmed.id,
      history: history([[null, OPEN, ali.id, null], [OPEN, ASSIGNED, dina.id, null], [ASSIGNED, IN_PROGRESS, ahmed.id, null]]),
    },
  });
  const note = 'Replaced the four broken chairs with new ones.';
  await prisma.serviceRequest.create({
    data: {
      title: 'Broken chairs in seminar room', description: 'Four chairs in the seminar room have broken legs and are unsafe.',
      building: 'Block D', room: 'Seminar 1', priority: Priority.LOW, status: RESOLVED,
      categoryId: furniture.id, requesterId: sara.id, assignedTechnicianId: bilal.id, resolvedByTechnicianId: bilal.id, resolutionNote: note,
      history: history([[null, OPEN, sara.id, null], [OPEN, ASSIGNED, dina.id, null], [ASSIGNED, IN_PROGRESS, bilal.id, null], [IN_PROGRESS, RESOLVED, bilal.id, note]]),
    },
  });

  console.log('Seed finished. Password for every demo account:', PASSWORD);
  console.table((await prisma.user.findMany({ orderBy: { id: 'asc' } })).map((u) => ({ id: u.id, name: u.fullName, email: u.email, role: u.role })));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());