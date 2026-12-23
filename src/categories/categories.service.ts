import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isEmptyUpdate } from '../common/helpers';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

const NAME_TAKEN = 'A category with this name already exists';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  listActive() {
    return this.prisma.category.findMany({ where: { active: true }, orderBy: { id: 'asc' } });
  }

  findById(id: number) {
    return this.prisma.category.findUnique({ where: { id } });
  }

  async create(dto: CreateCategoryDto) {
    await this.assertNameIsFree(dto.name);
    try {
      return await this.prisma.category.create({
        data: { name: dto.name, description: dto.description, active: dto.active ?? true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  // Also used to deactivate: PATCH { "active": false }
  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.findById(id);
    if (!category) throw new NotFoundException('Category not found');
    if (isEmptyUpdate(dto)) throw new BadRequestException('Send at least one field to update');
    if (dto.name !== undefined) await this.assertNameIsFree(dto.name, id);

    try {
      // fields that are undefined are simply not changed
      return await this.prisma.category.update({
        where: { id },
        data: { name: dto.name, description: dto.description, active: dto.active },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  // names must be unique, ignoring upper/lower case
  private async assertNameIsFree(name: string, ignoreId?: number) {
    const taken = await this.prisma.category.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, NOT: ignoreId ? { id: ignoreId } : undefined },
    });
    if (taken) throw new ConflictException(NAME_TAKEN);
  }
}