import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableCors({ origin: 'http://localhost:5173' }); // allow the React app to call this API
  app.enableShutdownHooks(); // closes the database connection on Ctrl+C
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`FixFlow API running on http://localhost:${port}/api`);
}
bootstrap();