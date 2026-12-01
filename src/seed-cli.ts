import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DEMO_PASSWORD, seedStore } from './storage/seed';
import { FIXFLOW_STORE, FixflowStore } from './storage/store.interface';

// npm run seed : builds the seed data and prints what was created.
async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const store = app.get<FixflowStore>(FIXFLOW_STORE);
  seedStore(store);

  console.log('Seed finished. Password for every demo account:', DEMO_PASSWORD);
  console.table(store.users.map((u) => ({ id: u.id, name: u.fullName, email: u.email, role: u.role, categoryIds: u.categoryIds.join(',') })));
  console.log(`categories: ${store.categories.length}, requests: ${store.requests.length}, history rows: ${store.history.length}`);
  await app.close();
}
run();
