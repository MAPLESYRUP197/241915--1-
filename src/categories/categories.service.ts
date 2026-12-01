import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { isEmptyUpdate } from '../common/helpers';
import { FIXFLOW_STORE, FixflowStore } from '../storage/store.interface';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private store: FixflowStore) {}

  listActive() {
    return this.store.categories.filter((c) => c.active);
  }

  findById(id: number) {
    return this.store.categories.find((c) => c.id === id);
  }

  create(dto: CreateCategoryDto) {
    this.assertNameIsFree(dto.name);
    const category = {
      id: this.store.nextId('category'),
      name: dto.name,
      description: dto.description,
      active: dto.active ?? true,
    };
    this.store.categories.push(category);
    return category;
  }

  // Also used to deactivate: PATCH { "active": false }
  update(id: number, dto: UpdateCategoryDto) {
    const category = this.findById(id);
    if (!category) throw new NotFoundException('Category not found');
    if (isEmptyUpdate(dto)) throw new BadRequestException('Send at least one field to update');

    if (dto.name !== undefined) {
      this.assertNameIsFree(dto.name, id);
      category.name = dto.name;
    }
    if (dto.description !== undefined) category.description = dto.description;
    if (dto.active !== undefined) category.active = dto.active;
    return category;
  }

  // names must be unique, ignoring upper/lower case
  private assertNameIsFree(name: string, ignoreId?: number) {
    const taken = this.store.categories.some(
      (c) => c.id !== ignoreId && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw new ConflictException('A category with this name already exists');
  }
}
