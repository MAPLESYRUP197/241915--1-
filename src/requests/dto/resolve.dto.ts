import { IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/helpers';

export class ResolveDto {
  @Trim()
  @IsString()
  @MinLength(20)
  @MaxLength(1000)
  resolutionNote: string;
}
