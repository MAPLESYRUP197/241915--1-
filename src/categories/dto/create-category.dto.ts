import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/helpers';

export class CreateCategoryDto {
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  name: string;

  @Trim()
  @IsString()
  @MinLength(10)
  @MaxLength(300)
  description: string;

  @IsOptional()
  @IsBoolean() // a real boolean, "false" as text is rejected
  active?: boolean;
}
