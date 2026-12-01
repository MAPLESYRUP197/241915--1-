import { IsEnum, IsInt, IsString, Min, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/helpers';
import { Priority } from '../../storage/types';

export class CreateRequestDto {
  @Trim()
  @IsString()
  @MinLength(5)
  @MaxLength(100)
  title: string;

  @Trim()
  @IsString()
  @MinLength(20)
  @MaxLength(1000)
  description: string;

  @IsInt()
  @Min(1)
  categoryId: number;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  building: string;

  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  room: string;

  @IsEnum(Priority)
  priority: Priority;
}
