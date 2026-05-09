import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Trade } from '@skyroad/db';
import type { DbTradeSide, DbTradeStatus, DbExitReason } from '@skyroad/db';

export interface CreateTradeDto {
  userId: string;
  symbol: string;
  side: DbTradeSide;
  entryOrderId?: string;
  entryPrice?: number;
  quantity?: number;
  stopLoss?: number;
  takeProfit?: number;
  isPaper: boolean;
  strategyId?: string;
}

export interface CloseTradeDto {
  exitOrderId?: string;
  exitPrice?: number;
  pnl?: number;
  pnlPct?: number;
  feesTotal?: number;
  exitReason?: DbExitReason;
}

@Injectable()
export class TradesService {
  constructor(
    @InjectRepository(Trade)
    private readonly repo: Repository<Trade>,
  ) {}

  async create(dto: CreateTradeDto): Promise<Trade> {
    const trade = this.repo.create({
      userId: dto.userId,
      symbol: dto.symbol,
      side: dto.side,
      status: 'OPEN',
      feesTotal: 0,
      isPaper: dto.isPaper,
    });

    if (dto.entryOrderId) trade.entryOrderId = dto.entryOrderId;
    if (dto.entryPrice !== undefined) trade.entryPrice = dto.entryPrice;
    if (dto.quantity !== undefined) trade.quantity = dto.quantity;
    if (dto.stopLoss !== undefined) trade.stopLoss = dto.stopLoss;
    if (dto.takeProfit !== undefined) trade.takeProfit = dto.takeProfit;
    if (dto.strategyId) trade.strategyId = dto.strategyId;

    return this.repo.save(trade);
  }

  async close(tradeId: string, dto: CloseTradeDto): Promise<Trade> {
    const trade = await this.repo.findOne({ where: { id: tradeId } });
    if (!trade) throw new NotFoundException(`Trade ${tradeId} not found`);

    trade.status = 'CLOSED';
    trade.closedAt = new Date();

    if (dto.exitOrderId) trade.exitOrderId = dto.exitOrderId;
    if (dto.exitPrice !== undefined) trade.exitPrice = dto.exitPrice;
    if (dto.pnl !== undefined) trade.pnl = dto.pnl;
    if (dto.pnlPct !== undefined) trade.pnlPct = dto.pnlPct;
    if (dto.feesTotal !== undefined) trade.feesTotal = dto.feesTotal;
    if (dto.exitReason) trade.exitReason = dto.exitReason;

    return this.repo.save(trade);
  }

  async findByUser(
    userId: string,
    opts: { limit?: number; symbol?: string; status?: DbTradeStatus } = {},
  ): Promise<Trade[]> {
    const qb = this.repo
      .createQueryBuilder('t')
      .where('t.user_id = :userId', { userId })
      .orderBy('t.opened_at', 'DESC')
      .take(opts.limit ?? 50);

    if (opts.symbol) qb.andWhere('t.symbol = :symbol', { symbol: opts.symbol });
    if (opts.status) qb.andWhere('t.status = :status', { status: opts.status });

    return qb.getMany();
  }

  async findOpen(userId: string): Promise<Trade[]> {
    return this.repo.find({ where: { userId, status: 'OPEN' } });
  }

  async findById(id: string): Promise<Trade | null> {
    return this.repo.findOne({ where: { id } });
  }
}
