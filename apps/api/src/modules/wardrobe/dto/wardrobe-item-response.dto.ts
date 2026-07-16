import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  COLOR_FAMILIES,
  CONDITIONS,
  FORMALITIES,
  ITEM_STATUSES,
  OCCASIONS,
  PATTERNS,
  PROVENANCES,
  SEASONS,
  WARDROBE_CATEGORIES,
} from '../domain/wardrobe-item.entity';
import { WardrobeColorDto, WardrobeMaterialDto } from './create-wardrobe-item.dto';

/** A linked image, as returned on the item detail. */
export class WardrobeItemImageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['pending', 'uploaded', 'processed', 'failed'] })
  status!: string;

  @ApiProperty()
  isPrimary!: boolean;

  @ApiPropertyOptional({ nullable: true })
  position!: number | null;

  @ApiProperty()
  contentType!: string;
}

/**
 * Documentation-only view of a {@link WardrobeItem}. The controller returns the
 * domain object directly; this class exists so the OpenAPI schema is complete.
 */
export class WardrobeItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiPropertyOptional({ nullable: true })
  name!: string | null;

  @ApiProperty({ enum: WARDROBE_CATEGORIES })
  category!: string;

  @ApiPropertyOptional({ nullable: true })
  subcategory!: string | null;

  @ApiPropertyOptional({ nullable: true })
  brand!: string | null;

  @ApiPropertyOptional({ nullable: true })
  size!: string | null;

  @ApiPropertyOptional({ enum: PATTERNS, nullable: true })
  pattern!: string | null;

  @ApiPropertyOptional({ enum: FORMALITIES, nullable: true })
  formality!: string | null;

  @ApiPropertyOptional({ enum: CONDITIONS, nullable: true })
  condition!: string | null;

  @ApiPropertyOptional({ enum: COLOR_FAMILIES, nullable: true })
  primaryColorFamily!: string | null;

  @ApiProperty({ type: [WardrobeColorDto] })
  colors!: WardrobeColorDto[];

  @ApiProperty({ type: [WardrobeMaterialDto] })
  materials!: WardrobeMaterialDto[];

  @ApiProperty({ enum: SEASONS, isArray: true })
  seasons!: string[];

  @ApiProperty({ enum: OCCASIONS, isArray: true })
  occasions!: string[];

  @ApiProperty()
  isFavorite!: boolean;

  @ApiProperty({ enum: ITEM_STATUSES })
  status!: string;

  @ApiProperty({ enum: PROVENANCES })
  provenance!: string;

  @ApiProperty()
  wearCount!: number;

  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  lastWornAt!: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Vision output; null until Slice 4.' })
  aiMetadata!: unknown;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiPropertyOptional({ type: [WardrobeItemImageDto], description: 'Present on item detail.' })
  images?: WardrobeItemImageDto[];
}

/** A page of items with the total count. */
export class WardrobeItemPageResponseDto {
  @ApiProperty({ type: [WardrobeItemResponseDto] })
  items!: WardrobeItemResponseDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  offset!: number;
}
