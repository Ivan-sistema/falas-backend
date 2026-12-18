import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { LoginDto } from './auth.dto.js';
import { AdminAuthGuard, AdminRoleGuard } from './admin-auth.guard.js';
import { AuthService } from './auth.service.js';
import type { AdminPrincipal, AuthenticatedRequest } from './auth.types.js';
import { AdminUsersService } from './admin-users.service.js';
import {
  CreateEditorDto,
  UpdateEditorSectionsDto,
  UpdateEditorStatusDto,
} from './admin-users.dto.js';

const SESSION_COOKIE = 'falas_session';
const SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly adminUsers: AdminUsersService,
  ) {}

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() credentials: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ admin: AdminPrincipal }> {
    const { token, admin } = await this.auth.login(credentials);
    response.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'lax',
      path: '/api',
      maxAge: SESSION_MAX_AGE,
    });

    return { admin };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response): { ok: true } {
    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'lax',
      path: '/api',
    });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(AdminAuthGuard)
  me(
    @Req() request: AuthenticatedRequest,
  ): { admin: AdminPrincipal } {
    return {
      admin: request.admin,
    };
  }

  @Get('editors')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  findEditors() {
    return this.adminUsers.findEditors();
  }

  @Post('editors')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  createEditor(@Body() dto: CreateEditorDto) {
    return this.adminUsers.createEditor(dto);
  }

  @Patch('editors/:id/sections')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  updateEditorSections(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEditorSectionsDto,
  ) {
    return this.adminUsers.updateSections(id, dto);
  }

  @Patch('editors/:id/active')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  setEditorActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEditorStatusDto,
  ) {
    return this.adminUsers.setActive(id, dto);
  }
}
