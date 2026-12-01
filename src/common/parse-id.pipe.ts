import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Custom ID pipe: only whole numbers 1, 2, 3 ... are accepted.
// (ParseIntPipe would also accept 0 and negative numbers.)
@Injectable()
export class ParseIdPipe implements PipeTransform {
  transform(value: unknown): number {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new BadRequestException('ID must be a positive whole number');
    }
    return id;
  }
}
