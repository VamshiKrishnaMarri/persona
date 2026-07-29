import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsObject, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

/** Rendering/export choices only — never carries human data. */
export class AvatarGenerationOptionsDto {
  @ApiPropertyOptional({ description: 'Mesh container format (glb today).' })
  @IsOptional()
  @IsString()
  format?: string;

  @ApiPropertyOptional({ minimum: 128, maximum: 2048, description: 'Preview longest edge, px.' })
  @IsOptional()
  @IsInt()
  @Min(128)
  @Max(2048)
  previewSize?: number;

  @ApiPropertyOptional({ description: 'Source twin id, recorded on the avatar reference.' })
  @IsOptional()
  @IsString()
  twinId?: string;
}

/**
 * Generate a new immutable avatar version. Avatar is a PURE OUTPUT module, so its
 * only inputs are the canonical objects produced by Human Core plus render/export
 * options. The canonical shapes are validated for semantics by the service (which
 * owns the schema), so they are accepted here as opaque objects.
 */
export class GenerateAvatarDto {
  @ApiProperty({ description: 'CanonicalHuman produced by Human Core (source of truth).' })
  @IsObject()
  canonicalHuman!: Record<string, unknown>;

  @ApiProperty({ description: 'CanonicalBody produced by Human Core.' })
  @IsObject()
  canonicalBody!: Record<string, unknown>;

  @ApiPropertyOptional({ type: AvatarGenerationOptionsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AvatarGenerationOptionsDto)
  options?: AvatarGenerationOptionsDto;
}
