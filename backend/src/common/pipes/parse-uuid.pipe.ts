import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';
import { REGEX_PATTERNS } from '../constants';

/**
 * Custom UUID validation pipe that provides better error messages
 * and validates UUID v4 format strictly
 */
@Injectable()
export class ParseUUIDPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    if (!value) {
      throw new BadRequestException(`${metadata.data || 'ID'} is required`);
    }

    if (typeof value !== 'string') {
      throw new BadRequestException(`${metadata.data || 'ID'} must be a string`);
    }

    const trimmedValue = value.trim().toLowerCase();

    if (!REGEX_PATTERNS.UUID.test(trimmedValue)) {
      throw new BadRequestException(
        `${metadata.data || 'ID'} must be a valid UUID`,
      );
    }

    return trimmedValue;
  }
}

/**
 * Factory function for creating ParseUUIDPipe with custom error message
 */
export function ParseUUID(_paramName?: string): ParseUUIDPipe {
  return new ParseUUIDPipe();
}
