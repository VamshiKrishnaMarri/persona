import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CanonicalBody, CanonicalHuman } from '@persona/types';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { AvatarService } from './avatar.service';
import { GenerateAvatarDto } from './dto/generate-avatar.dto';
import type { AvatarGenerationOptions } from './interfaces/avatar.interfaces';

/**
 * Avatar REST surface. Guarded, user-scoped; binds HTTP to {@link AvatarService}
 * only. Avatar is a PURE OUTPUT module — no reconstruction, perception, or model
 * calls happen here or downstream of here. `generate` turns the canonical objects
 * produced by Human Core into a new immutable avatar version (synchronous:
 * assembly → export → preview → storage). Older versions stay retrievable.
 */
@ApiTags('avatar')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'avatar', version: '1' })
export class AvatarController {
  constructor(private readonly avatar: AvatarService) {}

  @Post('generate')
  @ApiOperation({
    summary: 'Render a new immutable avatar version from CanonicalHuman + CanonicalBody.',
  })
  @ApiOkResponse({ description: 'The generated avatar version with signed asset URLs.' })
  generate(@CurrentUser() principal: AuthenticatedUser, @Body() dto: GenerateAvatarDto) {
    const options: AvatarGenerationOptions = dto.options
      ? {
          ...(dto.options.format !== undefined ? { format: dto.options.format } : {}),
          ...(dto.options.previewSize !== undefined
            ? { previewSize: dto.options.previewSize }
            : {}),
          ...(dto.options.twinId !== undefined ? { twinId: dto.options.twinId } : {}),
        }
      : {};
    return this.avatar.generate(
      principal.userId,
      dto.canonicalHuman as unknown as CanonicalHuman,
      dto.canonicalBody as unknown as CanonicalBody,
      options,
    );
  }

  @Get('me')
  @ApiOperation({ summary: "The caller's latest avatar version." })
  me(@CurrentUser() principal: AuthenticatedUser) {
    return this.avatar.getLatest(principal.userId);
  }

  @Get('versions')
  @ApiOperation({ summary: "All of the caller's immutable avatar versions (newest first)." })
  versions(@CurrentUser() principal: AuthenticatedUser) {
    return this.avatar.listVersions(principal.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fetch one avatar version.' })
  get(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.avatar.get(principal.userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an avatar version and its stored assets.' })
  remove(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.avatar.remove(principal.userId, id);
  }
}
