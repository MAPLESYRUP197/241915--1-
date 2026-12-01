import { INestApplication } from '@nestjs/common';
import { hashPasswordSync } from '../src/common/hash';
import { EntityName, FIXFLOW_STORE, FixflowStore } from '../src/storage/store.interface';
import { Role } from '../src/storage/types';
import { api, createApp, login } from './helpers';

// A second, tiny implementation of the storage contract.
// It starts with ONE requester and ONE category, nothing else.
class FakeStore implements FixflowStore {
  users = [{ id: 1, fullName: 'Fake Requester', email: 'fake@test.dev', passwordHash: hashPasswordSync('Password123'), role: Role.REQUESTER, categoryIds: [] }];
  categories = [{ id: 1, name: 'Fake Category', description: 'Only exists in the fake store', active: true }];
  requests = [];
  history = [];
  feedback = [];
  private ids: Record<string, number> = { user: 1, category: 1 };
  nextId(entity: EntityName) {
    this.ids[entity] = (this.ids[entity] ?? 0) + 1;
    return this.ids[entity];
  }
  reset() {}
}

describe('Storage replacement through the FIXFLOW_STORE token', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Only the provider bound to the token is replaced. No service code is edited.
    app = await createApp((builder) => builder.overrideProvider(FIXFLOW_STORE).useValue(new FakeStore()));
  });
  afterAll(() => app.close());

  it('the same services now work on the fake data', async () => {
    const token = await login(app, 'fake@test.dev');
    const categories = await api(app).get('/api/categories').set('Authorization', `Bearer ${token}`);
    expect(categories.body.data).toEqual([{ id: 1, name: 'Fake Category', description: 'Only exists in the fake store', active: true }]);

    const created = await api(app).post('/api/requests').set('Authorization', `Bearer ${token}`).send({
      title: 'Fake request title', description: 'This request is saved in the fake store.', categoryId: 1, building: 'Fake', room: '1', priority: 'LOW',
    });
    expect(created.status).toBe(201);
    expect((app.get(FIXFLOW_STORE) as FakeStore).requests).toHaveLength(1);
  });

  it('the seeded users do not exist here', async () => {
    const res = await api(app).post('/api/auth/login').send({ email: 'ali@campus.test', password: 'Password123' });
    expect(res.status).toBe(401);
  });
});
