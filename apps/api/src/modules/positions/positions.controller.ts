import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PositionsService } from './positions.service';
import type { FastifyRequest } from 'fastify';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

@UseGuards(JwtAuthGuard)
@Controller('positions')
export class PositionsController {
  constructor(private readonly positionsService: PositionsService) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.positionsService.findByUser(req.user.userId);
  }
}
