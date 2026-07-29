import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ADVISOR_MODES,
  STYLE_FITS,
  STYLE_OCCASIONS,
  type AdvisorMode,
  type StyleFit,
  type StyleOccasion,
} from '@persona/types';

/**
 * Ask the AI Fashion Advisor for looks. `mode` is required; everything else is
 * optional context. A free-text `style` intent is the primary signal — the
 * advisor interprets it rather than matching keywords.
 */
export class AdviseDto {
  @ApiProperty({ enum: ADVISOR_MODES, description: 'Sourcing strategy.' })
  @IsIn(ADVISOR_MODES)
  mode!: AdvisorMode;

  @ApiPropertyOptional({ enum: STYLE_OCCASIONS })
  @IsOptional()
  @IsIn(STYLE_OCCASIONS)
  occasion?: StyleOccasion;

  @ApiPropertyOptional({ description: 'Free-text intent, e.g. "old money aesthetic".' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  style?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  colors?: string[];

  @ApiPropertyOptional({ enum: STYLE_FITS })
  @IsOptional()
  @IsIn(STYLE_FITS)
  fit?: StyleFit;

  @ApiPropertyOptional({ description: 'Free-text budget cue, e.g. "under $200".' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  budget?: string;

  @ApiPropertyOptional({ description: 'Free-text weather, e.g. "cold and rainy".' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  weather?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Titles of looks already rejected this session.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  avoid?: string[];
}
