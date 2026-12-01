import { IsEnum, IsInt, IsOptional, IsString, Min, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/helpers';
import { Priority } from '../../storage/types';

// Same rules as create, every field optional.
// status, requesterId, assignedTechnicianId, timestamps and history are not
// declared here, so forbidNonWhitelisted rejects them with 400.
export class UpdateRequestDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(5)
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(20)
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  building?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  room?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;
}
