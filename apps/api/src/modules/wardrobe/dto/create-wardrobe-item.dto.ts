import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  COLOR_FAMILIES,
  CONDITIONS,
  FORMALITIES,
  OCCASIONS,
  PATTERNS,
  PROVENANCES,
  SEASONS,
  WARDROBE_CATEGORIES,
  type ColorFamily,
  type Condition,
  type Formality,
  type Occasion,
  type Pattern,
  type Provenance,
  type Season,
  type WardrobeCategory,
} from '../domain/wardrobe-item.entity';

/** One colour on a garment. */
export class WardrobeColorDto {
  @ApiProperty({ enum: COLOR_FAMILIES })
  @IsIn(COLOR_FAMILIES)
  family!: ColorFamily;

  @ApiPropertyOptional({ example: 'navy' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({ example: '#1a2b3c', description: 'Hex colour, #RRGGBB.' })
  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'hex must be #RRGGBB' })
  hex?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

/** One material composition entry. */
export class WardrobeMaterialDto {
  @ApiProperty({ example: 'cotton' })
  @IsString()
  @MaxLength(50)
  name!: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, example: 95 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  percentage?: number;
}

/** Create a wardrobe item by manual attribute entry (RFC 0002). */
export class CreateWardrobeItemDto {
  @ApiProperty({ enum: WARDROBE_CATEGORIES, example: 'top' })
  @IsIn(WARDROBE_CATEGORIES)
  category!: WardrobeCategory;

  @ApiPropertyOptional({ example: 'Blue Oxford shirt' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 'shirt' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  subcategory?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @ApiPropertyOptional({ example: 'M' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  size?: string;

  @ApiPropertyOptional({ enum: PATTERNS })
  @IsOptional()
  @IsIn(PATTERNS)
  pattern?: Pattern;

  @ApiPropertyOptional({ enum: FORMALITIES })
  @IsOptional()
  @IsIn(FORMALITIES)
  formality?: Formality;

  @ApiPropertyOptional({ enum: CONDITIONS })
  @IsOptional()
  @IsIn(CONDITIONS)
  condition?: Condition;

  @ApiPropertyOptional({ enum: COLOR_FAMILIES })
  @IsOptional()
  @IsIn(COLOR_FAMILIES)
  primaryColorFamily?: ColorFamily;

  @ApiPropertyOptional({ type: [WardrobeColorDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => WardrobeColorDto)
  colors?: WardrobeColorDto[];

  @ApiPropertyOptional({ type: [WardrobeMaterialDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => WardrobeMaterialDto)
  materials?: WardrobeMaterialDto[];

  @ApiPropertyOptional({ enum: SEASONS, isArray: true })
  @IsOptional()
  @IsArray()
  @IsIn(SEASONS, { each: true })
  seasons?: Season[];

  @ApiPropertyOptional({ enum: OCCASIONS, isArray: true })
  @IsOptional()
  @IsArray()
  @IsIn(OCCASIONS, { each: true })
  occasions?: Occasion[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @ApiPropertyOptional({ enum: PROVENANCES, default: 'owned' })
  @IsOptional()
  @IsIn(PROVENANCES)
  provenance?: Provenance;
}
