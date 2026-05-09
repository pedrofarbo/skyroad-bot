import { Controller, Get, Post, Body, Query, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrdersService, type CreateOrderDto } from './orders.service';
import type { FastifyRequest } from 'fastify';
import type { DbOrderStatus } from '@skyroad/db';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(
    @Request() req: AuthRequest,
    @Query('limit') limit?: string,
    @Query('symbol') symbol?: string,
    @Query('status') status?: string,
  ) {
    const opts: { limit?: number; symbol?: string; status?: DbOrderStatus } = {};
    if (limit) opts.limit = parseInt(limit, 10);
    if (symbol) opts.symbol = symbol;
    if (status) opts.status = status as DbOrderStatus;
    return this.ordersService.findByUser(req.user.userId, opts);
  }

  @Post()
  create(@Request() req: AuthRequest, @Body() body: Omit<CreateOrderDto, 'userId'>) {
    return this.ordersService.create({ ...body, userId: req.user.userId });
  }
}
