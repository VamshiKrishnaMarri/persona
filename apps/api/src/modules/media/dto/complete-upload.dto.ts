import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

const MAX_BYTES = 100 * 1024 * 1024; // 100 MB hard ceiling
const MAX_DIMENSION = 20_000; // px

/** Confirm an upload completed; optional client-reported size/dimensions. */
export class CompleteUploadDto {
  @ApiPropertyOptional({ minimum: 0, maximum: MAX_BYTES })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_BYTES)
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
