import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { Trim } from '../../common/helpers';

export class RegisterDto {
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  fullName: string;

  // trimmed + lower-cased, so "A@x.com" and "a@x.com" are the same email
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  // passwords are never trimmed or changed
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/[A-Za-z]/, { message: 'password must contain at least one letter' })
  @Matches(/\d/, { message: 'password must contain at least one digit' })
  password: string;
}
