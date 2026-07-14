import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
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
  @ApiOperation({ summary: 'Register a new account and open a session.' })
  register(@Body() dto: RegisterDto, @Req() req: Request): Promise<AuthResult> {
    return this.auth.register({ email: dto.email, password: dto.password, ...requestMeta(req) });
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Authenticate with email + password and open a session.' })
  login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthResult> {
    return this.auth.login({ email: dto.email, password: dto.password, ...requestMeta(req) });
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a fresh access token.' })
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
