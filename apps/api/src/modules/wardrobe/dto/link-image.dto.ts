import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Link an already-uploaded {@link WardrobeImage} to a wardrobe item. */
export class LinkImageDto {
  @ApiProperty({ format: 'uuid', description: 'Id of an uploaded image owned by the caller.' })
  @IsUUID()
  imageId!: string;
}
