import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { trace } from '../common/trace';
import { UsersService } from '../users/users.service';

// Checks the Bearer token. Missing / invalid / expired -> 401.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwtService: JwtService, private usersService: UsersService) { }

  async canActivate(context: ExecutionContext) {
    trace('Guard: JwtAuthGuard');
    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or malformed Authorization header');
    }

    let payload: { sub: number };
    // 3. Verify token signature and expiration
    try {
      payload = await this.jwtService.verifyAsync(header.slice(7)); // checks signature + expiry
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    // 3. Verify token signature and expiration
    // The role comes from the stored user, not from the token.
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    // 5. Attach authenticated user to the request
    req.user = { id: user.id, role: user.role };
    return true;
  }
}
