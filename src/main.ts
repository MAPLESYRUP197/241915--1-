import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { seedStore } from './storage/seed';
import { FIXFLOW_STORE, FixflowStore } from './storage/store.interface';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
    app.enableCors({ origin: 'http://localhost:5173' }); // allow the React app to call this API
  seedStore(app.get<FixflowStore>(FIXFLOW_STORE)); // data is reset to the seed on every start
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`FixFlow API running on http://localhost:${port}/api`);
}
bootstrap();
