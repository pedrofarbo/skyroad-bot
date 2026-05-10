import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Signal } from '@skyroad/db';
import type { DbSignalStatus } from '@skyroad/db';

export interface CreateSignalDto {
  strategyId: string;
  userId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  signalPrice: number;
  stopLoss: number;
  takeProfit: number;
  confidence?: number;
  metadata?: Record<string, unknown>;
  status?: DbSignalStatus;
  rejectionReason?: string;
}

@Injectable()
export class SignalsService {
  constructor(
    @InjectRepository(Signal)
    private readonly repo: Repository<Signal>,
  ) {}

  async create(dto: CreateSignalDto): Promise<Signal> {
    const signal = this.repo.create({
      strategyId: dto.strategyId,
      userId: dto.userId,
      symbol: dto.symbol,
      side: dto.side,
      signalPrice: dto.signalPrice,
      stopLoss: dto.stopLoss,
      takeProfit: dto.takeProfit,
      status: 'PENDING',
    });

    if (dto.confidence !== undefined) signal.confidence = dto.confidence;
    if (dto.metadata) signal.metadata = dto.metadata;
    if (dto.status) signal.status = dto.status;
    if (dto.rejectionReason) signal.rejectionReason = dto.rejectionReason;

    return this.repo.save(signal);
  }

  async updateStatus(id: string, status: DbSignalStatus, rejectionReason?: string): Promise<Signal | null> {
    const signal = await this.repo.findOne({ where: { id } });
    if (!signal) return null;

    signal.status = status;
    if (rejectionReason) signal.rejectionReason = rejectionReason;

    return this.repo.save(signal);
  }

  async findById(id: string): Promise<Signal | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByStrategy(strategyId: string, limit = 50): Promise<Signal[]> {
    return this.repo.find({
      where: { strategyId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async findByUser(userId: string, limit = 50, symbol?: string): Promise<Signal[]> {
    return this.repo.find({
      where: symbol ? { userId, symbol } : { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}
