import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import type { ConsentScope, ConsentSource } from '../domain/consent.entity';

const CONSENT_SCOPES: readonly ConsentScope[] = [
  'camera',
  'photos',
  'location',
  'calendar',
  'analytics',
];
const CONSENT_SOURCES: readonly ConsentSource[] = ['onboarding', 'settings'];

/** A single consent decision. */
export class ConsentDto {
  @ApiProperty({ enum: CONSENT_SCOPES })
  @IsIn(CONSENT_SCOPES)
  scope!: ConsentScope;

  @ApiProperty()
  @IsBoolean()
  granted!: boolean;

  @ApiPropertyOptional({ enum: CONSENT_SOURCES, default: 'settings' })
  @IsOptional()
  @IsIn(CONSENT_SOURCES)
  source?: ConsentSource;
}
