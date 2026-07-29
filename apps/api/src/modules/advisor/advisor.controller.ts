import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { AdviseDto } from './dto/advise.dto';
import { AdvisorService } from './advisor.service';

/**
 * AI Fashion Advisor REST surface (Phase 3+). Guarded, user-scoped; binds HTTP
 * to {@link AdvisorService} only — no prompt logic here. One route: given an
 * intent + mode, return curated looks (owned pieces, pieces to acquire, and
 * wardrobe insights), always helping regardless of wardrobe size.
 */
@ApiTags('advisor')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'advisor', version: '1' })
export class AdvisorController {
  constructor(private readonly advisor: AdvisorService) {}

  @Post('advise')
  @ApiOperation({
    summary: 'Curate looks for an intent — from the wardrobe, completed, or from scratch.',
  })
  @ApiOkResponse({ description: 'Up to three looks with owned pieces, suggestions, and insights.' })
  advise(@CurrentUser() principal: AuthenticatedUser, @Body() dto: AdviseDto) {
    return this.advisor.advise(principal.userId, {
      mode: dto.mode,
      ...(dto.occasion !== undefined ? { occasion: dto.occasion } : {}),
      ...(dto.style !== undefined ? { style: dto.style } : {}),
      ...(dto.colors !== undefined ? { colors: dto.colors } : {}),
      ...(dto.fit !== undefined ? { fit: dto.fit } : {}),
      ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
      ...(dto.weather !== undefined ? { weather: dto.weather } : {}),
      ...(dto.avoid !== undefined ? { avoid: dto.avoid } : {}),
    });
  }
}
