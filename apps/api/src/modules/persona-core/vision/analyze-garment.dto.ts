import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Request a (feature-flagged) garment analysis for an item + one of its images. */
export class AnalyzeGarmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  imageId!: string;
}
