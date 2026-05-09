import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { z } from 'zod';
import type { FastifyRequest } from 'fastify';
import type { User } from '@skyroad/db';
import { AuthService } from './auth.service';

const RegisterDto = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() body: unknown) {
    const { email, password } = RegisterDto.parse(body);
    return this.authService.register(email, password);
  }

  @UseGuards(AuthGuard('local'))
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Req() req: FastifyRequest & { user: User }) {
    const ip = req.ip;
    return this.authService.login(req.user, ip);
  }
}
