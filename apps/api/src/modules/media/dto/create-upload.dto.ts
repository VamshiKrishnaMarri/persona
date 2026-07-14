import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ALLOWED_IMAGE_CONTENT_TYPES } from '../allowed-content-types';

/** Request a signed upload URL for an image of the given content type. */
export class CreateUploadDto {
  @ApiProperty({ enum: ALLOWED_IMAGE_CONTENT_TYPES, example: 'image/jpeg' })
  @IsIn(ALLOWED_IMAGE_CONTENT_TYPES)
  contentType!: string;
}
