import { INestApplication } from '@nestjs/common';

// Shared by main.ts and the tests, so both use the same /api prefix.
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
}
