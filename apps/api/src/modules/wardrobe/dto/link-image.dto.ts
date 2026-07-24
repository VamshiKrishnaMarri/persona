import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/** Link an already-uploaded {@link WardrobeImage} to a wardrobe item. */
export class LinkImageDto {
  @ApiProperty({ format: 'uuid', description: 'Id of an uploaded image owned by the caller.' })
  @IsUUID()
  imageId!: string;

  @ApiPropertyOptional({
    minimum: 0,
    description: 'Display order within the garment (0 = primary/first shown).',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}
