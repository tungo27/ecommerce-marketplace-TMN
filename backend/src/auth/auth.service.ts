import {
  Injectable,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

interface GoogleProfile {
  id: string;
  emails: { value: string }[];
  displayName: string;
  photos?: { value: string }[];
}

interface GoogleAuthResult {
  accessToken: string;
  role: Role;
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<RegisterResponseDto> {
    const { email, password, name, role } = registerDto;

    // Check if email already exists (case-insensitive)
    const existingUser = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash: hashedPassword,
        name,
        role: role as Role,
        isActive: true,
      },
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const { email, password, portal } = loginDto;

    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('This account was registered via Google. Please log in with Google.');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check the account status only after verifying credentials so callers
    // cannot distinguish a disabled account from a wrong password.
    if (!user.isActive) {
      throw new UnauthorizedException(
        'Account is disabled. Please contact support.',
      );
    }

    // Enforce portal separation server-side. Without this, a CUSTOMER could
    // sign in to the seller/admin portal (and vice versa); the frontends only
    // hid it in the UI. `portal` is optional so older clients keep working.
    if (portal === 'storefront' && user.role !== Role.CUSTOMER) {
      throw new ForbiddenException(
        'This portal is for customer accounts only. Please use the seller/admin portal.',
      );
    }

    if (portal === 'backoffice' && user.role === Role.CUSTOMER) {
      throw new ForbiddenException(
        'Your account does not have permission to access the seller/admin portal.',
      );
    }

    const payload = { sub: user.id, email: user.email, role: user.role, name: user.name };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
  async validateGoogleUser(
    profile: GoogleProfile,
    state?: string,
  ): Promise<GoogleAuthResult> {
    const { id, emails, displayName, photos } = profile;
    const email = emails[0].value.toLowerCase();
    const picture = photos && photos.length > 0 ? photos[0].value : undefined;

    let user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (user) {
      if (!user.isActive) {
        throw new UnauthorizedException(
          'Account is disabled. Please contact support.',
        );
      }

      if (!user.googleId) {
        user = await this.prisma.user.update({
          where: { email },
          data: { googleId: id },
        });
      }
    } else {
      // A public OAuth entry point must never be able to mint an ADMIN account.
      // Roles are only assigned from a strict allow-list; anything unknown
      // (including the legacy `admin` state) falls back to CUSTOMER.
      const role: Role = state === 'seller' ? Role.SELLER : Role.CUSTOMER;

      user = await this.prisma.user.create({
        data: {
          email,
          name: displayName,
          googleId: id,
          role,
          isActive: true,
          // passwordHash is optional, so we omit it for OAuth users
        },
      });
    }

    const payload = { sub: user.id, email: user.email, role: user.role, picture, name: user.name };
    const accessToken = await this.jwtService.signAsync(payload);

    return { accessToken, role: user.role };
  }
}
