import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ITEM_STATUSES, type ItemStatus } from '../domain/wardrobe-item.entity';
import { CreateWardrobeItemDto } from './create-wardrobe-item.dto';

/**
 * Update a wardrobe item. Every attribute from create is optional here; also
 * exposes `status` so an item can be archived/unarchived. Omitted fields are
 * left unchanged; arrays replace wholesale.
 */
export class UpdateWardrobeItemDto extends PartialType(CreateWardrobeItemDto) {
  @ApiPropertyOptional({ enum: ITEM_STATUSES })
  @IsOptional()
  @IsIn(ITEM_STATUSES)
  status?: ItemStatus;
}
