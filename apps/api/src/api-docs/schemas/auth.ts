// The signed-in session, as the auth routes return it.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class SessionUserDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userEmail })
  email: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userName })
  displayName: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.locales, example: SCHEMA_EXAMPLES.locale })
  preferredLocale: 'he' | 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ru' | 'pt-BR';

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.familyId })
  familyId?: string;
}

export class AuthSessionDto {
  @ApiProperty({ type: SessionUserDto })
  user: SessionUserDto;
}
