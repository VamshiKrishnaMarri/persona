import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../../auth/token/jwt-auth.guard';
import { GenerateTwinDto } from './generate-twin.dto';
import { TwinGenerationService } from './twin-generation.service';

/**
 * Human Core generation surface. Guarded, user-scoped. Dispatches a generation
 * job (async — returns a jobId immediately) and exposes stage-based status the
 * mobile app polls. The Digital Twin (avatar/GLB) is built downstream from the
 * CanonicalHuman this produces.
 */
@ApiTags('human-core')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'human-core/twin', version: '1' })
export class TwinGenerationController {
  constructor(private readonly generation: TwinGenerationService) {}

  @Post()
  @ApiOperation({ summary: 'Start twin generation (async); returns a jobId to poll.' })
  async create(@CurrentUser() principal: AuthenticatedUser, @Body() dto: GenerateTwinDto) {
    const { twinId, jobId } = await this.generation.generate(principal.userId, {
      ...(dto.heightCm !== undefined ? { heightCm: dto.heightCm } : {}),
      ...(dto.weightKg !== undefined ? { weightKg: dto.weightKg } : {}),
      ...(dto.images !== undefined ? { images: dto.images } : {}),
    });
    // Deliberately omit `driver` — the client must stay transport-agnostic (never
    // learns in-process vs BullMQ). It returns a domain reference only.
    return { twinId, jobId };
  }

  @Get(':jobId')
  @ApiOperation({ summary: 'Poll generation status (stage-based progress → ready/failed).' })
  @ApiOkResponse({ description: 'Stage, pct, and the CanonicalHuman once ready.' })
  status(@Param('jobId') jobId: string) {
    return this.generation.status(jobId);
  }
}
