import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { MeasurementDto } from './measurement.dto';

/** Upsert the caller's body profile (height/weight + manual measurements). */
export class SaveBodyProfileDto {
  @ApiPropertyOptional({ minimum: 50, maximum: 260, example: 178, description: 'Height (cm).' })
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(260)
  heightCm?: number;

  @ApiPropertyOptional({ minimum: 20, maximum: 400, example: 74, description: 'Weight (kg).' })
  @IsOptional()
  @IsNumber()
  @Min(20)
  @Max(400)
  weightKg?: number;

  @ApiPropertyOptional({ type: [MeasurementDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => MeasurementDto)
  measurements?: MeasurementDto[];
}
