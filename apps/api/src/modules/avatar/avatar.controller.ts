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
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { CreateAvatarDto } from './dto/create-avatar.dto';
import { AvatarService } from './avatar.service';

/**
 * Avatar (Digital Twin) REST surface. Guarded, user-scoped; binds HTTP to
 * {@link AvatarService} only — no provider or pipeline logic here. Generation is
 * asynchronous: `create`/`regenerate` return a `queued` avatar the client polls
 * via `GET /:id` until `ready` or `failed`.
 */
@ApiTags('avatar')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'avatar', version: '1' })
export class AvatarController {
  constructor(private readonly avatar: AvatarService) {}

  @Post('create')
  @ApiOperation({ summary: 'Start generating an avatar from two guided photos (async).' })
  @ApiOkResponse({ description: 'The queued avatar; poll GET /avatar/:id for status.' })
  create(@CurrentUser() principal: AuthenticatedUser, @Body() dto: CreateAvatarDto) {
    return this.avatar.create(principal.userId, toRequest(dto));
  }

  @Post('regenerate')
  @ApiOperation({ summary: 'Generate a new avatar version from fresh photos (async).' })
  regenerate(@CurrentUser() principal: AuthenticatedUser, @Body() dto: CreateAvatarDto) {
    return this.avatar.regenerate(principal.userId, toRequest(dto));
  }

  @Get('me')
  @ApiOperation({ summary: "The caller's current avatar." })
  me(@CurrentUser() principal: AuthenticatedUser) {
    return this.avatar.getLatest(principal.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fetch one avatar (poll for generation status).' })
  get(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.avatar.get(principal.userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an avatar and its stored assets.' })
  remove(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.avatar.remove(principal.userId, id);
  }
}

function toRequest(dto: CreateAvatarDto) {
  return {
    frontImageId: dto.frontImageId,
    ...(dto.heightCm !== undefined ? { heightCm: dto.heightCm } : {}),
    ...(dto.weightKg !== undefined ? { weightKg: dto.weightKg } : {}),
    ...(dto.sideImageId !== undefined ? { sideImageId: dto.sideImageId } : {}),
  };
}
