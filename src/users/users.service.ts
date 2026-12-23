import { ConflictException, Injectable } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { RegisterDto } from '../auth/dto/register.dto';
import { hashPassword } from '../common/hash';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findById(id: number) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  // a technician together with the categories he supports
  findTechnician(id: number) {
    return this.prisma.user.findFirst({
      where: { id, role: Role.TECHNICIAN },
      include: { supportedCategories: true },
    });
  }

  // Public registration always creates a REQUESTER.
  async register(dto: RegisterDto) {
    const passwordHash = await hashPassword(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: { fullName: dto.fullName, email: dto.email, passwordHash, role: Role.REQUESTER },
      });
      return this.toPublic(user);
    } catch (error) {
      // the unique email in the database decides, even if two registrations race
      if (isUniqueViolation(error)) throw new ConflictException('Email is already registered');
      throw error;
    }
  }

  // Never return the password hash.
  toPublic(user: User) {
    return { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
  }
}