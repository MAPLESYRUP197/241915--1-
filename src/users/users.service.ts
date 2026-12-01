import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { hashPassword } from '../common/hash';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { Role, UserRecord } from '../storage/types';
import { RegisterDto } from '../auth/dto/register.dto';

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private store: FixflowStore) {}

  findById(id: number) {
    return this.store.users.find((u) => u.id === id);
  }

  findByEmail(email: string) {
    return this.store.users.find((u) => u.email === email);
  }

  // Public registration always creates a REQUESTER.
  async register(dto: RegisterDto) {
    const passwordHash = await hashPassword(dto.password); // slow step first

    // From here to push() there is no await, so the duplicate check and the
    // insert cannot be split by another request.
    if (this.findByEmail(dto.email)) {
      throw new ConflictException('Email is already registered');
    }
    const user: UserRecord = {
      id: this.store.nextId('user'),
      fullName: dto.fullName,
      email: dto.email,
      passwordHash,
      role: Role.REQUESTER,
      categoryIds: [],
    };
    this.store.users.push(user);
    return this.toPublic(user);
  }

  // Never return the password hash.
  toPublic(user: UserRecord) {
    return { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
  }
}
