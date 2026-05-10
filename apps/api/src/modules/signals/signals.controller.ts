import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SignalsService } from './signals.service';
import type { FastifyRequest } from 'fastify';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

@UseGuards(JwtAuthGuard)
@Controller('signals')
export class SignalsController {
  constructor(private readonly signalsService: SignalsService) {}

  @Get('recent')
  getRecent(
    @Request() req: AuthRequest,
    @Query('limit') limit?: string,
    @Query('symbol') symbol?: string,
  ) {
    return this.signalsService.findByUser(
      req.user.userId,
      limit ? parseInt(limit, 10) : 20,
      symbol,
    );
  }
}
