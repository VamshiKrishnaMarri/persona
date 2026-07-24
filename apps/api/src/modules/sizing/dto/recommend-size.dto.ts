import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { MeasurementDto } from './measurement.dto';

/**
 * Ask for a size recommendation against a chart. If `measurements` is omitted,
 * the caller's saved body profile is used — so the same endpoint serves both
 * ad-hoc "try these measurements" and "use my profile" flows.
 */
export class RecommendSizeDto {
  @ApiProperty({ format: 'uuid', description: 'Size chart to recommend against.' })
  @IsUUID()
  chartId!: string;

  @ApiPropertyOptional({ type: [MeasurementDto], description: 'Overrides the saved profile.' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => MeasurementDto)
  measurements?: MeasurementDto[];
}
