import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { Throttle, ThrottlerGuard } from '@nestjs/throttler'

import type { Request, Response } from 'express'

import { parseCookies } from '@repo/nest-common/auth'
import { type AuthUser, CurrentUser, Public } from '@repo/nest-common/auth/nest'

import { env } from '../env'
import { CreateUploadDto } from '../files/dto/create-upload.dto'
import { PresignedUploadDto } from '../files/dto/presigned-upload.dto'
import { AuthService } from './auth.service'
import { AuthResponseDto, MeDto } from './dto/auth-response.dto'
import { ChangePasswordDto } from './dto/change-password.dto'
import { LoginDto } from './dto/login.dto'
import { RefreshDto } from './dto/refresh.dto'
import { RegisterDto } from './dto/register.dto'
import { SetAvatarDto } from './dto/set-avatar.dto'
import { UpdateProfileDto } from './dto/update-profile.dto'
import {
  PENDING_LINK_COOKIE,
  PendingLinks,
  pendingLinkCookieOptions,
} from './pending-links'
import {
  clearSessionCookies,
  clientMeta as meta,
  refreshTokenOf,
  sendSession,
} from './session-http'

/** Brute-force guard for credential endpoints (per IP), instead of the default limit. */
const CREDENTIALS_LIMIT = {
  default: { limit: env.AUTH_RATE_LIMIT, ttl: 60_000 },
}

/**
 * Browsers: tokens in httpOnly cookies (SameSite=Lax, path `/` so the web server's proxy can
 * refresh too). Native clients: `x-auth-transport: token` → tokens in the body, sent back as
 * `Authorization: Bearer` and `{ refreshToken }`.
 */
@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly pendingLinks: PendingLinks,
  ) {}

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('register')
  @ApiCreatedResponse({ type: AuthResponseDto })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendSession(req, res, await this.auth.register(dto, meta(req)))
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.login(dto, meta(req))
    // A provider sign-in from this browser waits for this account (`OAuthController`)
    const link = parseCookies(req.headers.cookie)[PENDING_LINK_COOKIE]
    if (link) {
      await this.pendingLinks.complete(link, session.user.id)
      res.clearCookie(PENDING_LINK_COOKIE, pendingLinkCookieOptions())
    }
    return sendSession(req, res, session)
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthResponseDto })
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const session = await this.auth.refresh(
        refreshTokenOf(req, dto.refreshToken),
        meta(req),
      )
      return sendSession(req, res, session)
    } catch (error) {
      if (error instanceof UnauthorizedException) clearSessionCookies(res)
      throw error
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async logout(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(refreshTokenOf(req, dto.refreshToken))
    clearSessionCookies(res)
  }

  @Get('me')
  @ApiOkResponse({ type: MeDto })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user)
  }

  @Patch('me')
  @ApiOkResponse({ type: MeDto })
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user, dto)
  }

  /** Presigned POST for a profile photo (JPEG, PNG or WebP, up to 2 MB). */
  @Post('me/avatar/uploads')
  @ApiCreatedResponse({ type: PresignedUploadDto })
  createAvatarUpload(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateUploadDto,
  ) {
    return this.auth.createAvatarUpload(user, dto)
  }

  @Put('me/avatar')
  @ApiOkResponse({ type: MeDto })
  setAvatar(@CurrentUser() user: AuthUser, @Body() { key }: SetAvatarDto) {
    return this.auth.setAvatar(user, key)
  }

  @Delete('me/avatar')
  @ApiOkResponse({ type: MeDto })
  removeAvatar(@CurrentUser() user: AuthUser) {
    return this.auth.setAvatar(user, null)
  }

  @Post('password')
  @Throttle(CREDENTIALS_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user, dto)
  }
}
