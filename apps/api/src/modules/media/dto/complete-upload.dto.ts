import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { MAX_UPLOAD_BYTES } from '../allowed-content-types';

const MAX_DIMENSION = 20_000; // px

/**
 * Confirm an upload completed; optional client-reported dimensions. `sizeBytes`
 * is an advisory hint only — the server reads the authoritative size back from
 * storage (HEAD) and ignores the client's value.
 */
export class CompleteUploadDto {
  @ApiPropertyOptional({ minimum: 0, maximum: MAX_UPLOAD_BYTES })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_UPLOAD_BYTES)
  sizeBytes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DIMENSION })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DIMENSION)
  width?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DIMENSION })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DIMENSION)
  height?: number;
}
