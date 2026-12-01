import { IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/helpers';

export class ReopenDto {
  @Trim()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason: string;
}
