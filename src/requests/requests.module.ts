import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CategoriesModule } from '../categories/categories.module';
import { StorageModule } from '../storage/storage.module';
import { UsersModule } from '../users/users.module';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';

@Module({
  imports: [StorageModule, AuthModule, UsersModule, CategoriesModule],
  controllers: [RequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
