import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Request multi-garment extraction from one uploaded (source) image. */
export class ExtractGarmentsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The uploaded source image to extract garments from.',
  })
  @IsUUID()
  imageId!: string;
}
