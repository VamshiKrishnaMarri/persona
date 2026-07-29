import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * Create (or regenerate) an avatar. Only a single full-length photo is required;
 * height (for scale/sizing) and a side photo (for depth) are optional. The
 * photos are referenced by uploaded image ids and treated as temporary inputs.
 */
export class CreateAvatarDto {
  @ApiProperty({ format: 'uuid', description: 'Uploaded full-length front photo id.' })
  @IsUUID()
  frontImageId!: string;

  @ApiPropertyOptional({
    minimum: 50,
    maximum: 260,
    description: 'Height in cm (for accurate scale/sizing).',
  })
  @IsOptional()
  @IsNumber()
  @Min(50)
  @Max(260)
  heightCm?: number;

  @ApiPropertyOptional({ minimum: 20, maximum: 400, description: 'Weight in kilograms.' })
  @IsOptional()
  @IsNumber()
  @Min(20)
  @Max(400)
  weightKg?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Optional side-view photo id (better depth).',
  })
  @IsOptional()
  @IsUUID()
  sideImageId?: string;
}
