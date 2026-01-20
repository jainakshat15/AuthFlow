import { IsString, IsOptional, IsUUID } from 'class-validator';

/**
 * DTO for token refresh
 * The refresh token can be provided in the body or extracted from cookies
 */
export class RefreshTokenDto {
  @IsString({ message: 'Refresh token must be a string' })
  @IsOptional()
  @IsUUID('4', { message: 'Invalid refresh token format' })
  refreshToken?: string;
}
