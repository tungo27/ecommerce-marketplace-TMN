import { Controller, Post, Body, HttpCode, HttpStatus, Get, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';

import { GoogleOAuthGuard } from './guards/google-oauth.guard';

interface GoogleCallbackRequest extends Request {
  user?: {
    accessToken?: string;
    role?: string;
  };
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // Giới hạn 5 request/phút cho đăng ký
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  async register(@Body() registerDto: RegisterDto): Promise<RegisterResponseDto> {
    return this.authService.register(registerDto);
  }

  // Giới hạn 5 request/phút cho đăng nhập
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(loginDto);
  }

  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  async googleAuth() {
    // Guards redirects to Google
  }

  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  googleAuthRedirect(
    @Req() req: GoogleCallbackRequest,
    @Res() res: Response,
  ) {
    // req.user contains the token and role from GoogleStrategy
    const token = req.user?.accessToken;
    const role = req.user?.role;

    const frontendUrl =
      process.env.FRONTEND_URL || 'http://localhost:3000';
    const backofficeUrl =
      process.env.BACKOFFICE_URL || 'http://localhost:3001';

    // Google passes back the state parameter. Only `customer` and `seller`
    // are meaningful; anything else (including the legacy `admin` value)
    // falls back to the customer portal.
    const rawState =
      typeof req.query.state === 'string' ? req.query.state : 'customer';
    const target =
      rawState === 'seller' || rawState === 'admin' ? rawState : 'customer';
    const isBackoffice = target !== 'customer';
    const redirectBase = isBackoffice ? backofficeUrl : frontendUrl;

    if (!token || !role) {
      return res.redirect(`${frontendUrl}/login?error=oauth`);
    }

    // Mirror the password-login portal rules so Google can never hand a token
    // to the wrong portal (or escalate a CUSTOMER into the backoffice).
    const portalMismatch =
      (isBackoffice && role === 'CUSTOMER') ||
      (!isBackoffice && role !== 'CUSTOMER');

    if (portalMismatch) {
      const loginPath = isBackoffice
        ? target === 'admin'
          ? '/admin/login'
          : '/seller/login'
        : '/login';
      return res.redirect(`${redirectBase}${loginPath}?error=portal`);
    }

    return res.redirect(
      `${redirectBase}/oauth-callback?token=${encodeURIComponent(token)}&target=${target}`,
    );
  }
}
