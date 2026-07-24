import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNumber, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { FIT_STYLES, type FitStyle } from '@persona/types';

/** Save a recommended size for a brand chart onto the caller's profile. */
export class SaveRecommendationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  chartId!: string;

  @ApiProperty({ example: 'Persona Demo — Men’s Tops' })
  @IsString()
  @MaxLength(120)
  chartName!: string;

  @ApiProperty({ example: 'M' })
  @IsString()
  @MaxLength(40)
  size!: string;

  @ApiProperty({ enum: FIT_STYLES, example: 'regular' })
  @IsIn(FIT_STYLES)
  fit!: FitStyle;

  @ApiProperty({ minimum: 0, maximum: 1, example: 0.82 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;
}
