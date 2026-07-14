import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthResponseDto } from './dto/auth-response.dto';

/** Stricter limit for credential endpoints to blunt brute-force (docs/0010-security.md). */
const AUTH_RATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };
import { type AuthResult, AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { CurrentUser } from './token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from './token/jwt-auth.guard';

/**
 * Authentication surface (REST). Register/login/refresh/logout are public;
 * `/auth/me` requires a valid access token. Sessions are revocable via logout
 * and rotated on refresh (docs/0010-security.md, ADR 0005).
 */
@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle(AUTH_RATE_LIMIT)
  @ApiOperation({ summary: 'Register a new account and open a session.' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  register(@Body() dto: RegisterDto, @Req() req: Request): Promise<AuthResult> {
    return this.auth.register({ email: dto.email, password: dto.password, ...requestMeta(req) });
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(AUTH_RATE_LIMIT)
  @ApiOperation({ summary: 'Authenticate with email + password and open a session.' })
  @ApiOkResponse({ type: AuthResponseDto })
  login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthResult> {
    return this.auth.login({ email: dto.email, password: dto.password, ...requestMeta(req) });
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a fresh access token.' })
  @ApiOkResponse({ type: AuthResponseDto })
  refresh(@Body() dto: RefreshDto): Promise<AuthResult> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke the session behind the given refresh token.' })
  async logout(@Body() dto: RefreshDto): Promise<void> {
    await this.auth.logout(dto.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the authenticated principal.' })
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() principal: AuthenticatedUser): { userId: string } {
    return { userId: principal.userId };
  }
}

function requestMeta(req: Request): { userAgent: string | null; ip: string | null } {
  const userAgent = req.headers['user-agent'];
  return { userAgent: typeof userAgent === 'string' ? userAgent : null, ip: req.ip ?? null };
}
