import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'The email of the user',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    example: 'password123',
    description: 'The password of the user',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  /**
   * Which portal the user is logging into. Optional for backwards
   * compatibility, but both first-party frontends always send it so the API
   * can reject accounts that do not belong to that portal.
   */
  @ApiPropertyOptional({
    enum: ['storefront', 'backoffice'],
    description: 'Portal the credentials are being used on',
  })
  @IsOptional()
  @IsIn(['storefront', 'backoffice'])
  portal?: 'storefront' | 'backoffice';
}
