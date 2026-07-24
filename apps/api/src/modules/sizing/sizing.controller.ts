import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { RecommendSizeDto } from './dto/recommend-size.dto';
import { SaveBodyProfileDto } from './dto/save-body-profile.dto';
import { SaveRecommendationDto } from './dto/save-recommendation.dto';
import { SizingService } from './sizing.service';

/**
 * Sizing REST surface (Phase 2). Guarded, user-scoped; binds HTTP to
 * {@link SizingService} only. The `/recommend` route works today from
 * manually-entered measurements and is unchanged when AI estimation lands —
 * the measurements just arrive from a different source.
 */
@ApiTags('sizing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'sizing', version: '1' })
export class SizingController {
  constructor(private readonly sizing: SizingService) {}

  @Get('profile')
  @ApiOperation({ summary: "Get the caller's body profile." })
  getProfile(@CurrentUser() principal: AuthenticatedUser) {
    return this.sizing.getProfile(principal.userId);
  }

  @Put('profile')
  @ApiOperation({ summary: "Create or update the caller's body profile." })
  saveProfile(@CurrentUser() principal: AuthenticatedUser, @Body() dto: SaveBodyProfileDto) {
    return this.sizing.saveProfile(principal.userId, {
      ...(dto.heightCm !== undefined ? { heightCm: dto.heightCm } : {}),
      ...(dto.weightKg !== undefined ? { weightKg: dto.weightKg } : {}),
      measurements: dto.measurements ?? [],
    });
  }

  @Get('charts')
  @ApiOperation({ summary: 'List available brand size charts.' })
  listCharts(@Query('garmentCategory') garmentCategory?: string) {
    return this.sizing.listCharts(garmentCategory);
  }

  @Get('charts/:id')
  @ApiOperation({ summary: 'Get one size chart.' })
  getChart(@Param('id', ParseUUIDPipe) id: string) {
    return this.sizing.getChart(id);
  }

  @Post('recommend')
  @ApiOperation({
    summary: 'Recommend a size against a chart (uses the profile if no measurements).',
  })
  @ApiOkResponse({ description: 'A size recommendation with confidence and fit notes.' })
  recommend(@CurrentUser() principal: AuthenticatedUser, @Body() dto: RecommendSizeDto) {
    return this.sizing.recommend(principal.userId, dto.chartId, dto.measurements, dto.fit);
  }

  @Post('recommendations')
  @ApiOperation({ summary: "Save a recommended size onto the caller's profile." })
  saveRecommendation(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: SaveRecommendationDto,
  ) {
    return this.sizing.saveRecommendation(principal.userId, dto, new Date().toISOString());
  }
}
