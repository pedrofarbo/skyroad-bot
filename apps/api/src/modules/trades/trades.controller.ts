import { Controller, Get, Param, Query, UseGuards, Request, NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TradesService } from './trades.service';
import type { FastifyRequest } from 'fastify';
import type { DbTradeStatus } from '@skyroad/db';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

@UseGuards(JwtAuthGuard)
@Controller('trades')
export class TradesController {
  constructor(private readonly tradesService: TradesService) {}

  @Get()
  findAll(
    @Request() req: AuthRequest,
    @Query('limit') limit?: string,
    @Query('symbol') symbol?: string,
    @Query('status') status?: string,
  ) {
    const opts: { limit?: number; symbol?: string; status?: DbTradeStatus } = {};
    if (limit) opts.limit = parseInt(limit, 10);
    if (symbol) opts.symbol = symbol;
    if (status) opts.status = status as DbTradeStatus;
    return this.tradesService.findByUser(req.user.userId, opts);
  }

  @Get('open')
  findOpen(@Request() req: AuthRequest) {
    return this.tradesService.findOpen(req.user.userId);
  }

  @Get(':id')
  async findOne(@Request() req: AuthRequest, @Param('id') id: string) {
    const trade = await this.tradesService.findById(id);
    if (!trade || trade.userId !== req.user.userId) throw new NotFoundException();
    return trade;
  }
}
