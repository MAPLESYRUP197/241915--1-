import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { ParseIdPipe } from '../common/parse-id.pipe';
import { Roles } from '../common/roles.decorator';
import { trace } from '../common/trace';
import { Role } from '../storage/types';
import { AssignDto } from './dto/assign.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { FeedbackDto } from './dto/feedback.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenDto } from './dto/reopen.dto';
import { ResolveDto } from './dto/resolve.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

// Controller = HTTP only (routes, roles, status codes). Rules live in the service.
@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  constructor(private requestsService: RequestsService) {}

  @Post() // 201
  @Roles(Role.REQUESTER)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRequestDto) {
    trace('Controller: RequestsController.create');
    return this.requestsService.create(user, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListRequestsQueryDto) {
    return this.requestsService.list(user, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.requestsService.findOne(user, id);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  update(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: UpdateRequestDto) {
    return this.requestsService.update(user, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.requestsService.cancel(user, id);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @Roles(Role.DISPATCHER)
  assign(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: AssignDto) {
    return this.requestsService.assign(user, id, dto);
  }

  @Post(':id/start')
  @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  start(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.requestsService.start(user, id);
  }

  @Post(':id/resolve')
  @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  resolve(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ResolveDto) {
    return this.requestsService.resolve(user, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  close(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.requestsService.close(user, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  reopen(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ReopenDto) {
    return this.requestsService.reopen(user, id, dto);
  }

  @Post(':id/feedback') // 201
  @Roles(Role.REQUESTER)
  feedback(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: FeedbackDto) {
    return this.requestsService.addFeedback(user, id, dto);
  }
}
