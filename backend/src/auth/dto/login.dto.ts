import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { AUTH_CONSTANTS, VALIDATION } from '../../common/constants';

/**
 * DTO for user login
 * Includes strict validation and sanitization
 */
export class LoginDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @MaxLength(VALIDATION.MAX_EMAIL_LENGTH, {
    message: `Email must not exceed ${VALIDATION.MAX_EMAIL_LENGTH} characters`,
  })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email!: string;

  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(AUTH_CONSTANTS.MIN_PASSWORD_LENGTH, {
    message: `Password must be at least ${AUTH_CONSTANTS.MIN_PASSWORD_LENGTH} characters`,
  })
  @MaxLength(AUTH_CONSTANTS.MAX_PASSWORD_LENGTH, {
    message: `Password must not exceed ${AUTH_CONSTANTS.MAX_PASSWORD_LENGTH} characters`,
  })
  password!: string;
}
