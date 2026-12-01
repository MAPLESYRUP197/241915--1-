import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { seedStore } from '../src/storage/seed';
import { FIXFLOW_STORE, FixflowStore } from '../src/storage/store.interface';
import { api, createApp, login, validRequest } from './helpers';

// Seed accounts (password Password123): ali=1, sara=2 (requesters), ahmed=3 [cat 1,3],
// bilal=4 [cat 2,4], usman=5 [all] (technicians), dina=6 (dispatcher).
describe('FixFlow API', () => {
  let app: INestApplication;
  let store: FixflowStore;
  let ali: string, sara: string, ahmed: string, bilal: string, usman: string, dina: string;

  beforeAll(async () => {
    app = await createApp();
    store = app.get(FIXFLOW_STORE);
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    seedStore(store); // fresh data for every test
    ali = await login(app, 'ali@campus.test');
    sara = await login(app, 'sara@campus.test');
    ahmed = await login(app, 'ahmed@campus.test');
    bilal = await login(app, 'bilal@campus.test');
    usman = await login(app, 'usman@campus.test');
    dina = await login(app, 'dina@campus.test');
  });

  const post = (path: string, token: string, body: object = {}) =>
    api(app).post(`/api/${path}`).set('Authorization', `Bearer ${token}`).send(body);
  const get = (path: string, token: string) =>
    api(app).get(`/api/${path}`).set('Authorization', `Bearer ${token}`);
  const patch = (path: string, token: string, body: object) =>
    api(app).patch(`/api/${path}`).set('Authorization', `Bearer ${token}`).send(body);

  const newRequest = async (token: string, overrides: object = {}) =>
    (await post('requests', token, validRequest(overrides))).body.data.id as number;
  const assign = (id: number, technicianId: number) => post(`requests/${id}/assign`, dina, { technicianId });
  const NOTE = 'Replaced the faulty part and tested it.';

  // ---------- 1. accounts and access ----------
  describe('accounts and access control', () => {
    it('registers a requester, hides the hash, normalizes the email, rejects duplicates', async () => {
      const res = await api(app).post('/api/auth/register').send({ fullName: 'New Person', email: '  New.Person@Campus.TEST ', password: 'secret123' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({ id: 7, fullName: 'New Person', email: 'new.person@campus.test', role: 'REQUESTER' });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(res.headers['x-request-id']).toBe(res.body.requestId);

      const dup = await api(app).post('/api/auth/register').send({ fullName: 'Other Name', email: 'NEW.person@campus.test', password: 'secret123' });
      expect(dup.status).toBe(409);
    });

    it('rejects role escalation, extra fields and weak passwords', async () => {
      const base = { fullName: 'Hacker Man', email: 'h@campus.test', password: 'secret123' };
      expect((await api(app).post('/api/auth/register').send({ ...base, role: 'DISPATCHER' })).status).toBe(400);
      expect((await api(app).post('/api/auth/register').send({ ...base, id: 99 })).status).toBe(400);
      expect((await api(app).post('/api/auth/register').send({ ...base, password: 'short1' })).status).toBe(400);
      expect((await api(app).post('/api/auth/register').send({ ...base, password: 'onlyletters' })).status).toBe(400);
      expect((await api(app).post('/api/auth/register').send({ ...base, password: '12345678' })).status).toBe(400);
      expect((await api(app).post('/api/auth/register').send({ ...base, fullName: '   ab   ' })).status).toBe(400);
    });

    it('logs in, and rejects a wrong password or unknown email with 401', async () => {
      const ok = await api(app).post('/api/auth/login').send({ email: 'ALI@campus.test', password: 'Password123' });
      expect(ok.status).toBe(200);
      expect(ok.body.data.accessToken).toBeDefined();
      expect(ok.body.data.user.passwordHash).toBeUndefined();
      expect((await api(app).post('/api/auth/login').send({ email: 'ali@campus.test', password: 'wrongpass1' })).status).toBe(401);
      expect((await api(app).post('/api/auth/login').send({ email: 'nobody@campus.test', password: 'Password123' })).status).toBe(401);
    });

    it('rejects missing, invalid and expired tokens with 401', async () => {
      expect((await api(app).get('/api/categories')).status).toBe(401);
      expect((await get('categories', 'not.a.token')).status).toBe(401);
      const expired = app.get(JwtService).sign({ sub: 1, role: 'REQUESTER' }, { expiresIn: '-10s' });
      expect((await get('categories', expired)).status).toBe(401);
    });

    it('blocks cross-role operations with 403', async () => {
      expect((await post('requests', dina, validRequest())).status).toBe(403); // dispatcher cannot impersonate a requester
      expect((await post('requests', ahmed, validRequest())).status).toBe(403);
      expect((await post('categories', ali, { name: 'Gardening', description: 'Trees and grass around campus' })).status).toBe(403);
      const id = await newRequest(ali);
      expect((await post(`requests/${id}/assign`, ahmed, { technicianId: 3 })).status).toBe(403); // technician cannot assign
      expect((await post(`requests/${id}/close`, dina)).status).toBe(403);
      expect((await get('reports/technicians', ali)).status).toBe(403);
    });

    it('blocks access to another requester\'s record (403) but not a missing one (404)', async () => {
      const id = await newRequest(ali);
      expect((await get(`requests/${id}`, sara)).status).toBe(403);
      expect((await post(`requests/${id}/cancel`, sara)).status).toBe(403);
      expect((await patch(`requests/${id}`, sara, { room: '202' })).status).toBe(403);
      expect((await post(`requests/${id}/close`, sara)).status).toBe(403);
      expect((await get(`requests/${id}`, ahmed)).status).toBe(403); // technician not assigned
      expect((await get(`requests/${id}`, dina)).status).toBe(200);
      expect((await get('requests/9999', ali)).status).toBe(404);
    });
  });

  // ---------- 2. categories, search, pagination ----------
  describe('categories and request discovery', () => {
    it('lists active categories, manages them as dispatcher, and keeps old requests after deactivation', async () => {
      expect((await get('categories', ali)).body.data).toHaveLength(4);

      const created = await post('categories', dina, { name: 'Gardening', description: 'Trees and grass around campus' });
      expect(created.status).toBe(201);
      expect(created.body.data.active).toBe(true);
      expect((await post('categories', dina, { name: 'gardening', description: 'Trees and grass around campus' })).status).toBe(409);
      expect((await post('categories', dina, { name: 'Ab', description: 'too short' })).status).toBe(400);

      const id = await newRequest(ali, { categoryId: 1 });
      expect((await patch('categories/1', dina, { active: false })).status).toBe(200);
      expect((await patch('categories/1', dina, {})).status).toBe(400); // empty body
      expect((await patch('categories/1', dina, { active: 'false' })).status).toBe(400); // not a real boolean
      expect((await get('categories', ali)).body.data.map((c: any) => c.id)).not.toContain(1);
      expect((await post('requests', ali, validRequest({ categoryId: 1 }))).status).toBe(400); // no new requests
      expect((await get(`requests/${id}`, ali)).status).toBe(200); // old request is still there
      expect((await patch('categories/999', dina, { active: false })).status).toBe(404);
    });

    it('combines search, filters and pagination, with role scoping before totals', async () => {
      await newRequest(ali, { title: 'Broken socket in lab', categoryId: 1, priority: 'HIGH' });
      await newRequest(ali, { title: 'Broken Chair in lab', categoryId: 4, priority: 'LOW' });
      await newRequest(ali, { title: 'Water tap broken', categoryId: 2, priority: 'HIGH' });

      // dispatcher sees everything: 4 seeded + 3 new
      const all = await get('requests', dina);
      expect(all.body.data.pagination).toEqual({ page: 1, limit: 10, totalItems: 7, totalPages: 1 });

      // case-insensitive search + priority filter together
      const both = await get('requests?search=BROKEN&priority=HIGH', ali);
      expect(both.body.data.items.map((r: any) => r.title).sort()).toEqual(['Broken socket in lab', 'Water tap broken']);
      expect((await get('requests?search=broken&categoryId=4&status=OPEN&priority=LOW', ali)).body.data.pagination.totalItems).toBe(1);

      // requester only sees own: ali has 2 seeded + 3 new = 5, sara has 2
      expect((await get('requests', ali)).body.data.pagination.totalItems).toBe(5);
      expect((await get('requests', sara)).body.data.pagination.totalItems).toBe(2);
      // technician only sees assigned: ahmed has the seeded wifi job
      const tech = await get('requests', ahmed);
      expect(tech.body.data.items.map((r: any) => r.title)).toEqual(['WiFi down in computer lab']);

      // pagination: newest first
      const page1 = await get('requests?limit=2&page=1', dina);
      const page2 = await get('requests?limit=2&page=2', dina);
      expect(page1.body.data.items.map((r: any) => r.id)).toEqual([7, 6]);
      expect(page2.body.data.items.map((r: any) => r.id)).toEqual([5, 4]);
      expect(page1.body.data.pagination).toEqual({ page: 1, limit: 2, totalItems: 7, totalPages: 4 });
      expect((await get('requests?page=99', dina)).body.data.items).toEqual([]);
    });

    it('rejects invalid pagination, filters, unknown query fields and malformed ids', async () => {
      for (const bad of ['page=0', 'page=1.5', 'page=abc', 'limit=0', 'limit=51', 'limit=2.5', 'status=WRONG', 'priority=URGENT', 'categoryId=0', 'categoryId=x', 'foo=1']) {
        const res = await get(`requests?${bad}`, dina);
        expect([bad, res.status]).toEqual([bad, 400]);
      }
      expect((await get('requests?limit=50', dina)).status).toBe(200);
      for (const id of ['abc', '0', '-1', '1.5']) {
        expect([id, (await get(`requests/${id}`, dina)).status]).toEqual([id, 400]);
      }
      expect((await patch('categories/abc', dina, { active: false })).status).toBe(400);
    });
  });

  // ---------- 3. workflow ----------
  describe('request workflow', () => {
    it('validates creation and rejects unknown, forbidden and short fields', async () => {
      expect((await post('requests', ali, validRequest({ description: 'too short' }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ title: '     ' }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ priority: 'URGENT' }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ categoryId: '1' }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ categoryId: 99 }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ status: 'CLOSED' }))).status).toBe(400);
      expect((await post('requests', ali, validRequest({ requesterId: 2 }))).status).toBe(400);
      const ok = await post('requests', ali, validRequest({ title: '  Trimmed title  ' }));
      expect(ok.status).toBe(201);
      expect(ok.body.data).toMatchObject({ title: 'Trimmed title', status: 'OPEN', requesterId: 1, assignedTechnicianId: null });
    });

    it('runs the full flow OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED, then feedback and dashboards', async () => {
      const id = await newRequest(ali);
      expect((await assign(id, 3)).body.data.status).toBe('ASSIGNED');
      expect((await post(`requests/${id}/start`, ahmed)).body.data.status).toBe('IN_PROGRESS');
      expect((await post(`requests/${id}/resolve`, ahmed, { resolutionNote: NOTE })).body.data.status).toBe('RESOLVED');
      expect((await post(`requests/${id}/close`, ali)).body.data.status).toBe('CLOSED');

      const fb = await post(`requests/${id}/feedback`, ali, { rating: 5, comment: 'Quick and clean work' });
      expect(fb.status).toBe(201);
      expect(fb.body.data.technicianId).toBe(3);

      // details: assignment + chronological history
      const details = (await get(`requests/${id}`, ali)).body.data;
      expect(details.assignment).toEqual({ technicianId: 3, technicianName: 'Ahmed Technician' });
      expect(details.history.map((h: any) => [h.oldStatus, h.newStatus, h.actorId, h.note])).toEqual([
        [null, 'OPEN', 1, null],
        ['OPEN', 'ASSIGNED', 6, null],
        ['ASSIGNED', 'IN_PROGRESS', 3, null],
        ['IN_PROGRESS', 'RESOLVED', 3, NOTE],
        ['RESOLVED', 'CLOSED', 1, null],
      ]);
      expect((await get(`requests/${id}`, ahmed)).status).toBe(200); // technician sees history of own job

      // dashboards are counted from stored data
      const requesterDash = (await get('dashboard', ali)).body.data;
      expect(requesterDash.countsByStatus).toEqual({ OPEN: 1, ASSIGNED: 0, IN_PROGRESS: 1, RESOLVED: 0, CLOSED: 1, CANCELLED: 0 });
      const techDash = (await get('dashboard', ahmed)).body.data;
      expect(techDash.currentWorkload).toBe(1); // only the seeded wifi job is still active
      expect(techDash.countsByStatus.CLOSED).toBe(1);
      const dispatcherDash = (await get('dashboard', dina)).body.data;
      expect(dispatcherDash.countsByStatus).toEqual({ OPEN: 1, ASSIGNED: 1, IN_PROGRESS: 1, RESOLVED: 1, CLOSED: 1, CANCELLED: 0 });
      expect(dispatcherDash.countsByCategory.find((c: any) => c.name === 'Electrical').count).toBe(2);
      expect(dispatcherDash.technicians.find((t: any) => t.technicianId === 3)).toMatchObject({ feedbackCount: 1, averageRating: 5 });
      expect(dispatcherDash.technicians.find((t: any) => t.technicianId === 4).averageRating).toBeNull();
    });

    it('rejects completion before start, unassigned technicians, and edit/cancel after assignment', async () => {
      const id = await newRequest(ali);
      await assign(id, 3);
      expect((await post(`requests/${id}/resolve`, ahmed, { resolutionNote: NOTE })).status).toBe(409); // not started yet
      expect((await post(`requests/${id}/start`, usman)).status).toBe(403); // not the assigned technician
      expect((await post(`requests/${id}/resolve`, usman, { resolutionNote: NOTE })).status).toBe(403);
      expect((await patch(`requests/${id}`, ali, { room: '555' })).status).toBe(409);
      expect((await post(`requests/${id}/cancel`, ali)).status).toBe(409);
      expect((await post(`requests/${id}/start`, ahmed)).status).toBe(200);
      expect((await post(`requests/${id}/start`, ahmed)).status).toBe(409); // already started
      expect((await post(`requests/${id}/resolve`, ahmed, { resolutionNote: 'too short' })).status).toBe(400);
      expect((await post(`requests/${id}/close`, ali)).status).toBe(409); // not resolved yet
      expect((await post(`requests/${id}/feedback`, ali, { rating: 4 })).status).toBe(409); // early feedback
    });

    it('edits and cancels OPEN requests; edits are validated and cannot change protected fields', async () => {
      const id = await newRequest(ali);
      const edited = await patch(`requests/${id}`, ali, { title: 'New title here', priority: 'HIGH' });
      expect(edited.status).toBe(200);
      expect(edited.body.data).toMatchObject({ title: 'New title here', priority: 'HIGH', requesterId: 1, status: 'OPEN' });
      expect((await patch(`requests/${id}`, ali, {})).status).toBe(400);
      expect((await patch(`requests/${id}`, ali, { status: 'CLOSED' })).status).toBe(400);
      expect((await patch(`requests/${id}`, ali, { requesterId: 2 })).status).toBe(400);
      expect((await patch(`requests/${id}`, ali, { assignedTechnicianId: 3 })).status).toBe(400);
      expect((await patch(`requests/${id}`, ali, { createdAt: 'x' })).status).toBe(400);
      expect((await patch(`requests/${id}`, ali, { description: 'short' })).status).toBe(400);

      const cancelled = await post(`requests/${id}/cancel`, ali);
      expect(cancelled.body.data.status).toBe('CANCELLED');
      expect((await post(`requests/${id}/cancel`, ali)).status).toBe(409); // terminal
      expect((await patch(`requests/${id}`, ali, { room: '9' })).status).toBe(409);
      expect((await assign(id, 3)).status).toBe(409);
    });

    it('rejects a sixth active request, a fourth technician job, and an unsupported category', async () => {
      // sara has 2 active seeded requests, so 3 more are allowed
      for (let i = 0; i < 3; i++) expect((await post('requests', sara, validRequest({ categoryId: 2 }))).status).toBe(201);
      const historyBefore = store.history.length;
      expect((await post('requests', sara, validRequest({ categoryId: 2 }))).status).toBe(409);
      expect(store.history.length).toBe(historyBefore); // failed action wrote nothing

      // cancelling one frees a slot (CANCELLED does not count)
      const mine = (await get('requests?status=OPEN', sara)).body.data.items;
      await post(`requests/${mine[0].id}/cancel`, sara);
      expect((await post('requests', sara, validRequest({ categoryId: 2 }))).status).toBe(201);

      // bilal supports categories 2 and 4 and has 0 active jobs: 3 fit, the 4th does not
      const open = (await get('requests?status=OPEN', sara)).body.data.items.map((r: any) => r.id);
      expect(open.length).toBe(3);
      for (const id of open) expect((await assign(id, 4)).status).toBe(200);
      const fourth = await newRequest(ali, { categoryId: 2 }); // a fourth plumbing job for bilal
      const requestsBefore = JSON.stringify(store.requests);
      const historyBefore2 = store.history.length;
      expect((await assign(fourth, 4)).status).toBe(409);
      expect(JSON.stringify(store.requests)).toBe(requestsBefore);
      expect(store.history.length).toBe(historyBefore2);

      // unsupported category: ahmed supports 1 and 3 only; request 1 (Electrical) is fine, a Plumbing one is not
      expect((await assign(fourth, 3)).status).toBe(400);
      expect((await assign(fourth, 99)).status).toBe(404); // no such technician
      expect((await assign(fourth, 1)).status).toBe(404); // user 1 is not a technician
      expect((await post(`requests/${fourth}/assign`, dina, { technicianId: '3' })).status).toBe(400);
    });

    it('reopens with a reason, clears the assignment, keeps history, and re-attributes feedback', async () => {
      const id = await newRequest(ali);
      await assign(id, 3);
      await post(`requests/${id}/start`, ahmed);
      await post(`requests/${id}/resolve`, ahmed, { resolutionNote: NOTE });

      expect((await post(`requests/${id}/reopen`, ali, { reason: 'too short' })).status).toBe(400);
      expect((await post(`requests/${id}/reopen`, sara, { reason: 'Still not working properly' })).status).toBe(403);
      const reopened = await post(`requests/${id}/reopen`, ali, { reason: 'It stopped working again' });
      expect(reopened.body.data).toMatchObject({ status: 'OPEN', assignedTechnicianId: null });
      expect((await get(`requests/${id}`, ahmed)).status).toBe(403); // old technician lost access
      expect((await post(`requests/${id}/close`, ali)).status).toBe(409);

      // reassign to a different technician, finish and close
      expect((await assign(id, 5)).status).toBe(200);
      await post(`requests/${id}/start`, usman);
      await post(`requests/${id}/resolve`, usman, { resolutionNote: NOTE });
      await post(`requests/${id}/close`, ali);

      const history = (await get(`requests/${id}`, ali)).body.data.history;
      expect(history.map((h: any) => h.newStatus)).toEqual(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
      expect(history[4]).toMatchObject({ oldStatus: 'RESOLVED', newStatus: 'OPEN', note: 'It stopped working again' });

      // feedback: early/duplicate rejected, attributed to the LAST technician
      expect((await post(`requests/${id}/feedback`, sara, { rating: 3 })).status).toBe(403);
      expect((await post(`requests/${id}/feedback`, ali, { rating: 6 })).status).toBe(400);
      expect((await post(`requests/${id}/feedback`, ali, { rating: 4.5 })).status).toBe(400);
      expect((await post(`requests/${id}/feedback`, ali, { rating: 4, comment: 'x'.repeat(501) })).status).toBe(400);
      expect((await post(`requests/${id}/feedback`, ali, { rating: 4 })).status).toBe(201);
      expect((await post(`requests/${id}/feedback`, ali, { rating: 5 })).status).toBe(409);

      const report = (await get('reports/technicians', dina)).body.data;
      expect(report.find((t: any) => t.technicianId === 5)).toMatchObject({ feedbackCount: 1, averageRating: 4 });
      expect(report.find((t: any) => t.technicianId === 3)).toMatchObject({ feedbackCount: 0, averageRating: null });
    });

    it('rounds the average rating to two decimals', async () => {
      const ids = [await newRequest(ali), await newRequest(ali), await newRequest(ali)];
      for (const [i, id] of ids.entries()) {
        await assign(id, 3);
        await post(`requests/${id}/start`, ahmed);
        await post(`requests/${id}/resolve`, ahmed, { resolutionNote: NOTE });
        await post(`requests/${id}/close`, ali);
        await post(`requests/${id}/feedback`, ali, { rating: [5, 4, 4][i] });
      }
      const report = (await get('reports/technicians', dina)).body.data;
      expect(report.find((t: any) => t.technicianId === 3).averageRating).toBe(4.33);
    });

    it('rejects a reopen when the owner already has five active requests', async () => {
      // sara: seeded #2 (ASSIGNED) and #4 (RESOLVED) + 3 new = 5 active
      for (let i = 0; i < 3; i++) await post('requests', sara, validRequest({ categoryId: 2 }));
      expect((await post('requests/4/reopen', sara, { reason: 'Chairs broke again today' })).status).toBe(409);
      expect((await get('requests/4', sara)).body.data.status).toBe('RESOLVED'); // unchanged

      // free one slot, then the reopen works
      const open = (await get('requests?status=OPEN', sara)).body.data.items[0].id;
      await post(`requests/${open}/cancel`, sara);
      const res = await post('requests/4/reopen', sara, { reason: 'Chairs broke again today' });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ status: 'OPEN', assignedTechnicianId: null });
    });
  });

  // ---------- 4. concurrency ----------
  describe('competing requests near a limit', () => {
    it('never lets more than five active requests exist when creates race', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, () => post('requests', ali, validRequest())));
      const created = results.filter((r) => r.status === 201).length;
      expect(created).toBe(3); // ali already has 2 active seeded requests
      expect(results.filter((r) => r.status === 409).length).toBe(9);
      expect(store.requests.filter((r) => r.requesterId === 1 && !['CLOSED', 'CANCELLED'].includes(r.status))).toHaveLength(5);
      expect(store.history.filter((h) => h.actorId === 1 && h.oldStatus === null)).toHaveLength(2 + 3); // 2 seeded + 3 created
    });

    it('never lets a technician pass three jobs when assignments race', async () => {
      const ids: number[] = [];
      for (let i = 0; i < 3; i++) ids.push(await newRequest(sara, { categoryId: 2 })); // sara has 2 active -> only 3 fit
      const results = await Promise.all(ids.map((id) => assign(id, 4)));
      expect(results.filter((r) => r.status === 200)).toHaveLength(3);

      const more = [await newRequest(ali, { categoryId: 2 }), await newRequest(ali, { categoryId: 2 })];
      const racing = await Promise.all(more.map((id) => assign(id, 4)));
      expect(racing.every((r) => r.status === 409)).toBe(true);
      expect(store.requests.filter((r) => r.assignedTechnicianId === 4 && ['ASSIGNED', 'IN_PROGRESS'].includes(r.status))).toHaveLength(3);
    });

    it('lets only one of two competing assignments win for the same request', async () => {
      const id = await newRequest(ali);
      const results = await Promise.all([assign(id, 3), assign(id, 5)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(store.history.filter((h) => h.requestId === id)).toHaveLength(2); // creation + one assignment
    });
  });

  // ---------- 5. cross-cutting ----------
  describe('request id and response wrapping', () => {
    it('adds X-Request-Id, wraps successes, and leaves errors as normal Nest errors', async () => {
      const ok = await get('categories', ali);
      expect(ok.body).toEqual({ success: true, data: expect.any(Array), requestId: ok.headers['x-request-id'] });
      const fail = await get('requests/9999', ali);
      expect(fail.status).toBe(404);
      expect(fail.body.success).toBeUndefined();
      expect(fail.body.statusCode).toBe(404);
      expect(fail.headers['x-request-id']).toBeDefined();
      expect(JSON.stringify(fail.body)).not.toMatch(/stack|passwordHash/);
    });
  });
});
