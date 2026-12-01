import { hashPasswordSync } from '../common/hash';
import { FixflowStore } from './store.interface';
import { Priority, RequestRecord, RequestStatus, Role } from './types';

export const DEMO_PASSWORD = 'Password123';

// Fills the store with demo data. It always starts with reset(), so running it
// twice gives exactly the same data (reproducible seed).
export function seedStore(store: FixflowStore) {
  store.reset();
  const passwordHash = hashPasswordSync(DEMO_PASSWORD);

  const addUser = (fullName: string, email: string, role: Role, categoryIds: number[] = []) => {
    const user = { id: store.nextId('user'), fullName, email, passwordHash, role, categoryIds };
    store.users.push(user);
    return user;
  };

  const addCategory = (name: string, description: string) => {
    const category = { id: store.nextId('category'), name, description, active: true };
    store.categories.push(category);
    return category;
  };

  const note = (r: RequestRecord, oldStatus: RequestStatus | null, newStatus: RequestStatus, actorId: number, text: string | null) => {
    store.history.push({
      id: store.nextId('history'),
      requestId: r.id,
      oldStatus,
      newStatus,
      actorId,
      note: text,
      createdAt: new Date().toISOString(),
    });
    r.status = newStatus;
  };

  const addRequest = (requesterId: number, categoryId: number, title: string, description: string, building: string, room: string, priority: Priority) => {
    const now = new Date().toISOString();
    const r: RequestRecord = {
      id: store.nextId('request'),
      title, description, categoryId, building, room, priority,
      status: RequestStatus.OPEN,
      requesterId,
      assignedTechnicianId: null,
      resolutionNote: null,
      resolvedByTechnicianId: null,
      createdAt: now,
      updatedAt: now,
    };
    store.requests.push(r);
    note(r, null, RequestStatus.OPEN, requesterId, null); // creation event
    return r;
  };

  // users: ids 1-2 requesters, 3-5 technicians, 6 dispatcher
  const ali = addUser('Ali Requester', 'ali@campus.test', Role.REQUESTER);
  const sara = addUser('Sara Requester', 'sara@campus.test', Role.REQUESTER);
  const ahmed = addUser('Ahmed Technician', 'ahmed@campus.test', Role.TECHNICIAN, [1, 3]);
  const bilal = addUser('Bilal Technician', 'bilal@campus.test', Role.TECHNICIAN, [2, 4]);
  const usman = addUser('Usman Technician', 'usman@campus.test', Role.TECHNICIAN, [1, 2, 3, 4]);
  addUser('Dina Dispatcher', 'dina@campus.test', Role.DISPATCHER);

  addCategory('Electrical', 'Lights, sockets, projectors and wiring problems');
  addCategory('Plumbing', 'Leaking pipes, taps, washrooms and drainage');
  addCategory('IT Support', 'Network, WiFi, computers and lab equipment');
  addCategory('Furniture', 'Broken desks, chairs, boards and cupboards');

  // representative requests in different states
  addRequest(ali.id, 1, 'Projector flickering in lecture hall', 'The projector in lecture hall B keeps flickering and turns off.', 'Block B', 'LH-2', Priority.HIGH);

  const leak = addRequest(sara.id, 2, 'Leaking pipe near washroom', 'Water is leaking from the pipe next to the ground floor washroom.', 'Block A', 'Ground', Priority.MEDIUM);
  leak.assignedTechnicianId = usman.id;
  note(leak, RequestStatus.OPEN, RequestStatus.ASSIGNED, 6, null);

  const wifi = addRequest(ali.id, 3, 'WiFi down in computer lab', 'No WiFi signal at all in computer lab 3 since this morning.', 'Block C', 'Lab 3', Priority.HIGH);
  wifi.assignedTechnicianId = ahmed.id;
  note(wifi, RequestStatus.OPEN, RequestStatus.ASSIGNED, 6, null);
  note(wifi, RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS, ahmed.id, null);

  const chairs = addRequest(sara.id, 4, 'Broken chairs in seminar room', 'Four chairs in the seminar room have broken legs and are unsafe.', 'Block D', 'Seminar 1', Priority.LOW);
  chairs.assignedTechnicianId = bilal.id;
  chairs.resolvedByTechnicianId = bilal.id;
  chairs.resolutionNote = 'Replaced the four broken chairs with new ones.';
  note(chairs, RequestStatus.OPEN, RequestStatus.ASSIGNED, 6, null);
  note(chairs, RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS, bilal.id, null);
  note(chairs, RequestStatus.IN_PROGRESS, RequestStatus.RESOLVED, bilal.id, chairs.resolutionNote);
}
