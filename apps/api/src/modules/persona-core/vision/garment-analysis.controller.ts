import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../../auth/token/jwt-auth.guard';
import { AnalyzeGarmentDto } from './analyze-garment.dto';
import { GarmentAnalysisService } from './garment-analysis.service';

/**
 * Persona Core's garment-analysis surface (ADR 0011). Feature-flagged
 * (`VISION_ENABLED`); returns 202 immediately and runs the pipeline
 * asynchronously. Suggestions land in the item's `aiMetadata`; the person
 * verifies them via the Wardrobe module before anything reaches the domain.
 */
@ApiTags('analysis')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'analysis/garment', version: '1' })
export class GarmentAnalysisController {
  constructor(private readonly analysis: GarmentAnalysisService) {}

  @Post()
  @HttpCode(202)
  @ApiOperation({
    summary: 'Queue AI garment analysis for an item image (async, suggestions only).',
  })
  @ApiAcceptedResponse({ description: 'Analysis queued; poll the item for aiMetadata.status.' })
  analyze(@CurrentUser() principal: AuthenticatedUser, @Body() dto: AnalyzeGarmentDto) {
    return this.analysis.requestAnalysis(principal.userId, dto.itemId, dto.imageId);
  }
}
