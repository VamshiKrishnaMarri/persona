import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { ConsentDto } from './dto/consent.dto';
import { OnboardingDto } from './dto/onboarding.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

/**
 * The authenticated user's own account surface (REST CRUD — docs/0009-api.md).
 * Every route requires a valid access token; the principal comes from the guard,
 * so a user can only ever touch their own rows (per-user ownership,
 * docs/0010-security.md).
 */
@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the current account and its profile.' })
  async me(@CurrentUser() principal: AuthenticatedUser) {
    const user = await this.users.getById(principal.userId);
    const profile = await this.users.getProfile(principal.userId);
    return { id: user.id, email: user.email, status: user.status, profile };
  }

  @Patch('me/profile')
  @ApiOperation({ summary: 'Create or update the current profile.' })
  updateProfile(@CurrentUser() principal: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(principal.userId, dto);
  }

  @Post('me/onboarding')
  @ApiOperation({ summary: 'Complete onboarding: set the profile and record consents.' })
  onboarding(@CurrentUser() principal: AuthenticatedUser, @Body() dto: OnboardingDto) {
    return this.users.completeOnboarding(principal.userId, {
      profile: dto.profile,
      consents: dto.consents,
    });
  }

  @Get('me/consents')
  @ApiOperation({ summary: 'List the current consent decision per scope.' })
  consents(@CurrentUser() principal: AuthenticatedUser) {
    return this.users.listConsents(principal.userId);
  }

  @Post('me/consents')
  @ApiOperation({ summary: 'Record a consent decision.' })
  recordConsent(@CurrentUser() principal: AuthenticatedUser, @Body() dto: ConsentDto) {
    return this.users.recordConsent(principal.userId, {
      scope: dto.scope,
      granted: dto.granted,
      source: dto.source ?? 'settings',
    });
  }
}
