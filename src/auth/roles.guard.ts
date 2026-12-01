import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../common/roles.decorator';
import { trace } from '../common/trace';
import { Role } from '../storage/types';

// Reads @Roles(...) and compares it with the logged-in user's role.
// Wrong role -> 403. (Ownership checks are done in the services.)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    trace('Guard: RolesGuard');
    const allowed = this.reflector.get<Role[] | undefined>(ROLES_KEY, context.getHandler());
    if (!allowed) return true; // any logged-in user
    const user = context.switchToHttp().getRequest().user;
    if (!allowed.includes(user.role)) {
      throw new ForbiddenException('Your role is not allowed to do this');
    }
    return true;
  }
}
