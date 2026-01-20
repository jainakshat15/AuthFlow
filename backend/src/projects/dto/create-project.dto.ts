import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsUrl,
  Matches,
  IsNotEmpty,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { VALIDATION, REGEX_PATTERNS } from '../../common/constants';

/**
 * DTO for creating a new project
 * Includes validation for all fields with security considerations
 */
export class CreateProjectDto {
  @IsString({ message: 'Project name must be a string' })
  @IsNotEmpty({ message: 'Project name is required' })
  @MinLength(1, { message: 'Project name cannot be empty' })
  @MaxLength(VALIDATION.MAX_PROJECT_NAME_LENGTH, {
    message: `Project name must not exceed ${VALIDATION.MAX_PROJECT_NAME_LENGTH} characters`,
  })
  @Transform(({ value }) => value?.trim())
  name!: string;

  @IsString({ message: 'Domain must be a string' })
  @IsOptional()
  @MaxLength(VALIDATION.MAX_DOMAIN_LENGTH, {
    message: `Domain must not exceed ${VALIDATION.MAX_DOMAIN_LENGTH} characters`,
  })
  @Matches(REGEX_PATTERNS.DOMAIN, {
    message: 'Please provide a valid domain (e.g., example.com)',
  })
  @Transform(({ value }) => value?.toLowerCase().trim())
  domain?: string;

  @IsString({ message: 'Webhook URL must be a string' })
  @IsOptional()
  @MaxLength(VALIDATION.MAX_WEBHOOK_URL_LENGTH, {
    message: `Webhook URL must not exceed ${VALIDATION.MAX_WEBHOOK_URL_LENGTH} characters`,
  })
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false, // Allow localhost
    },
    { message: 'Please provide a valid webhook URL (http or https)' },
  )
  @Transform(({ value }) => value?.trim())
  webhookUrl?: string;
}

/**
 * DTO for updating a project
 * All fields are optional
 */
export class UpdateProjectDto {
  @IsString({ message: 'Project name must be a string' })
  @IsOptional()
  @MinLength(1, { message: 'Project name cannot be empty' })
  @MaxLength(VALIDATION.MAX_PROJECT_NAME_LENGTH, {
    message: `Project name must not exceed ${VALIDATION.MAX_PROJECT_NAME_LENGTH} characters`,
  })
  @Transform(({ value }) => value?.trim())
  name?: string;

  @IsString({ message: 'Domain must be a string' })
  @IsOptional()
  @MaxLength(VALIDATION.MAX_DOMAIN_LENGTH, {
    message: `Domain must not exceed ${VALIDATION.MAX_DOMAIN_LENGTH} characters`,
  })
  @Matches(REGEX_PATTERNS.DOMAIN, {
    message: 'Please provide a valid domain (e.g., example.com)',
  })
  @Transform(({ value }) => value?.toLowerCase().trim())
  domain?: string;

  @IsString({ message: 'Webhook URL must be a string' })
  @IsOptional()
  @MaxLength(VALIDATION.MAX_WEBHOOK_URL_LENGTH, {
    message: `Webhook URL must not exceed ${VALIDATION.MAX_WEBHOOK_URL_LENGTH} characters`,
  })
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
    },
    { message: 'Please provide a valid webhook URL (http or https)' },
  )
  @Transform(({ value }) => value?.trim())
  webhookUrl?: string;
}
