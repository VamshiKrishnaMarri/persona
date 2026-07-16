import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  ITEM_STATUSES,
  WARDROBE_CATEGORIES,
  type ItemStatus,
  type WardrobeCategory,
} from '../domain/wardrobe-item.entity';

/** Filters + pagination for `GET /wardrobe/items`. */
export class QueryWardrobeItemsDto {
  @ApiPropertyOptional({ enum: WARDROBE_CATEGORIES })
  @IsOptional()
  @IsIn(WARDROBE_CATEGORIES)
  category?: WardrobeCategory;

  @ApiPropertyOptional({
    enum: ITEM_STATUSES,
    default: 'active',
    description: 'Defaults to active; pass `archived` to list archived items.',
  })
  @IsOptional()
  @IsIn(ITEM_STATUSES)
  status?: ItemStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isFavorite?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
