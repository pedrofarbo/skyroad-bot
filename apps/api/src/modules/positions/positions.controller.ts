import { Controller, Get, Post, Param, Request, UseGuards, NotFoundException, BadRequestException, HttpCode } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PositionsService } from './positions.service';
import { OrdersService } from '../orders/orders.service';
import type { FastifyRequest } from 'fastify';
import type { SupportedSymbol } from '@skyroad/core';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

@UseGuards(JwtAuthGuard)
@Controller('positions')
export class PositionsController {
  constructor(
    private readonly positionsService: PositionsService,
    private readonly ordersService: OrdersService,
  ) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.positionsService.findByUser(req.user.userId);
  }

  @Post(':symbol/close')
  @HttpCode(200)
  async close(@Request() req: AuthRequest, @Param('symbol') symbol: string) {
    const { userId } = req.user;

    const position = await this.positionsService.findOne(userId, symbol);
    if (!position) throw new NotFoundException('Posição não encontrada');

    const qty = Number(position.quantity);
    if (qty <= 0) throw new BadRequestException('Posição já encerrada');

    // Cancel all pending SL/TP orders for this symbol
    await this.ordersService.cancelNewByUserAndSymbol(userId, symbol);

    // Place MARKET SELL for the full quantity
    const clientOrderId = `manual_close_${symbol}_${Date.now()}`;
    await this.ordersService.create({
      userId,
      clientOrderId,
      symbol: symbol as SupportedSymbol,
      side: 'SELL',
      type: 'MARKET',
      quantity: qty,
      isPaper: position.isPaper,
    });

    return { message: 'Ordem de encerramento criada', clientOrderId };
  }
}
