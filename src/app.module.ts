import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { ResponseInterceptor } from './common/response.interceptor';
import { AppValidationPipe } from './common/validation.pipe';
import { ReportsModule } from './reports/reports.module';
import { RequestsModule } from './requests/requests.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), // loads .env
    StorageModule,
    PrismaModule,
    UsersModule,
    AuthModule,
    CategoriesModule,
    RequestsModule,
    ReportsModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: AppValidationPipe }, // global ValidationPipe
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }, // global response wrapper
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*'); // every route
  }
}
