import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Order } from '@skyroad/db';
import type { DbOrderSide, DbOrderStatus, DbOrderType } from '@skyroad/db';
import type { SupportedSymbol } from '@skyroad/core';

export interface CreateOrderDto {
  userId: string;
  clientOrderId: string;
  symbol: SupportedSymbol;
  side: DbOrderSide;
  type: DbOrderType;
  quantity: number;
  price?: number;
  stopPrice?: number;
  isPaper: boolean;
  signalId?: string;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly repo: Repository<Order>,
  ) {}

  async create(dto: CreateOrderDto): Promise<Order> {
    const order = this.repo.create({
      userId: dto.userId,
      clientOrderId: dto.clientOrderId,
      symbol: dto.symbol,
      side: dto.side,
      type: dto.type,
      status: 'NEW',
      quantity: dto.quantity,
      filledQuantity: 0,
      fee: 0,
      isPaper: dto.isPaper,
    });
    if (dto.price !== undefined) order.price = dto.price;
    if (dto.stopPrice !== undefined) order.stopPrice = dto.stopPrice;
    if (dto.signalId) order.signalId = dto.signalId;
    return this.repo.save(order);
  }

  async updateStatus(
    clientOrderId: string,
    update: {
      status: DbOrderStatus;
      exchangeOrderId?: string;
      filledQuantity?: number;
      avgFillPrice?: number;
      fee?: number;
      feeAsset?: string;
      rawResponse?: Record<string, unknown>;
    },
  ): Promise<Order> {
    const order = await this.repo.findOne({ where: { clientOrderId } });
    if (!order) throw new NotFoundException(`Order ${clientOrderId} not found`);

    order.status = update.status;
    if (update.exchangeOrderId) order.exchangeOrderId = update.exchangeOrderId;
    if (update.filledQuantity !== undefined) order.filledQuantity = update.filledQuantity;
    if (update.avgFillPrice !== undefined) order.avgFillPrice = update.avgFillPrice;
    if (update.fee !== undefined) order.fee = update.fee;
    if (update.feeAsset) order.feeAsset = update.feeAsset;
    if (update.rawResponse) order.rawResponse = update.rawResponse;

    const saved = await this.repo.save(order);
    this.logger.log({ clientOrderId, status: update.status }, 'Order updated');
    return saved;
  }

  async findByUser(
    userId: string,
    opts: { limit?: number; symbol?: string; status?: DbOrderStatus } = {},
  ): Promise<Order[]> {
    const qb = this.repo
      .createQueryBuilder('o')
      .where('o.user_id = :userId', { userId })
      .orderBy('o.created_at', 'DESC')
      .take(opts.limit ?? 50);

    if (opts.symbol) qb.andWhere('o.symbol = :symbol', { symbol: opts.symbol });
    if (opts.status) qb.andWhere('o.status = :status', { status: opts.status });

    return qb.getMany();
  }

  async findByClientOrderId(clientOrderId: string): Promise<Order | null> {
    return this.repo.findOne({ where: { clientOrderId } });
  }

  async findNewPaperBySymbol(symbol: string): Promise<Order[]> {
    return this.repo.find({ where: { symbol, status: 'NEW', isPaper: true } });
  }

  async cancelNewByUserAndSymbol(userId: string, symbol: string): Promise<void> {
    await this.repo.update({ userId, symbol, status: 'NEW' }, { status: 'CANCELED' });
  }
}
