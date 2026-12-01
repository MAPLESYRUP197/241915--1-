import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../storage/types';

// The logged-in user, put on the request by JwtAuthGuard.
export interface AuthUser {
  id: number;
  role: Role;
}

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
