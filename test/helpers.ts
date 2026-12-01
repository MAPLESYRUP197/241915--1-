import { INestApplication } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

export async function createApp(customise?: (b: TestingModuleBuilder) => TestingModuleBuilder) {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (customise) builder = customise(builder);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

export async function login(app: INestApplication, email: string, password = 'Password123') {
  const res = await api(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken as string;
}

export const validRequest = (overrides: object = {}) => ({
  title: 'Projector not working',
  description: 'The projector in the room does not turn on at all.',
  categoryId: 1,
  building: 'Block A',
  room: '101',
  priority: 'MEDIUM',
  ...overrides,
});
