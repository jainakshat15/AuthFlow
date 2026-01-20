import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsNotEmpty,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { AUTH_CONSTANTS, VALIDATION, REGEX_PATTERNS } from '../../common/constants';

/**
 * DTO for user registration
 * Includes strict validation, password strength requirements, and sanitization
 */
export class RegisterDto {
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
  @Matches(REGEX_PATTERNS.STRONG_PASSWORD, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password!: string;

  @IsString({ message: 'Name must be a string' })
  @IsOptional()
  @MaxLength(VALIDATION.MAX_NAME_LENGTH, {
    message: `Name must not exceed ${VALIDATION.MAX_NAME_LENGTH} characters`,
  })
  @Transform(({ value }) => value?.trim())
  name?: string;
}
