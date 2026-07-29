import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../../auth/token/jwt-auth.guard';
import { ExtractGarmentsDto } from './extract-garments.dto';
import { GarmentExtractionService } from './garment-extraction.service';

/**
 * Multi-garment extraction surface. Feature-flagged (`VISION_ENABLED`); given
 * one uploaded source image it detects every garment, crops each into its own
 * image, and catalogues them — returning review candidates synchronously. The
 * source image is temporary analysis input; the user accepts crops as items.
 */
@ApiTags('extraction')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'extraction/garments', version: '1' })
export class GarmentExtractionController {
  constructor(private readonly extraction: GarmentExtractionService) {}

  @Post()
  @ApiOperation({ summary: 'Detect, crop, and catalogue every garment in one image.' })
  @ApiOkResponse({ description: 'Per-garment crop + suggested attributes to review.' })
  extract(@CurrentUser() principal: AuthenticatedUser, @Body() dto: ExtractGarmentsDto) {
    return this.extraction.extract(principal.userId, dto.imageId);
  }
}
