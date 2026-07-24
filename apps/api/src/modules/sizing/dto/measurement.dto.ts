import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, Max, Min } from 'class-validator';
import {
  MEASUREMENT_KEYS,
  MEASUREMENT_SOURCES,
  type MeasurementKey,
  type MeasurementSource,
} from '@persona/types';

/** One body measurement (centimetres) with provenance + optional confidence. */
export class MeasurementDto {
  @ApiProperty({ enum: MEASUREMENT_KEYS, example: 'chest' })
  @IsIn(MEASUREMENT_KEYS)
  key!: MeasurementKey;

  @ApiProperty({ example: 98, description: 'Centimetres.' })
  @IsNumber()
  @Min(1)
  @Max(300)
  value!: number;

  @ApiProperty({ enum: MEASUREMENT_SOURCES, example: 'manual' })
  @IsIn(MEASUREMENT_SOURCES)
  source!: MeasurementSource;

  @ApiPropertyOptional({ minimum: 0, maximum: 1, example: 0.8 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;
}
