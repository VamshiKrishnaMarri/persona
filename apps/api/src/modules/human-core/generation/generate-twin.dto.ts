import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

class CaptureImageRefDto {
  @IsString() view!: string;
  @IsString() storageKey!: string;
}

/** Start a twin generation. All optional — mock perception derives from height. */
export class GenerateTwinDto {
  @ApiPropertyOptional({ minimum: 50, maximum: 260 })
  @IsOptional()
  @IsNumber()
  @Min(50)
  @Max(260)
  heightCm?: number;

  @ApiPropertyOptional({ minimum: 20, maximum: 400 })
  @IsOptional()
  @IsNumber()
  @Min(20)
  @Max(400)
  weightKg?: number;

  @ApiPropertyOptional({ type: [CaptureImageRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CaptureImageRefDto)
  images?: CaptureImageRefDto[];
}
