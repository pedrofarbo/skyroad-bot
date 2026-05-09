import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Position } from '@skyroad/db';

@Injectable()
export class PositionsService {
  constructor(
    @InjectRepository(Position)
    private readonly repo: Repository<Position>,
  ) {}

  async upsert(
    userId: string,
    symbol: string,
    update: {
      quantity: number;
      avgEntryPrice?: number;
      unrealizedPnl?: number;
      isPaper: boolean;
    },
  ): Promise<Position> {
    let position = await this.repo.findOne({ where: { userId, symbol } });

    if (!position) {
      position = this.repo.create({ userId, symbol, quantity: 0, unrealizedPnl: 0, isPaper: update.isPaper });
    }

    position.quantity = update.quantity;
    position.unrealizedPnl = update.unrealizedPnl ?? 0;
    position.updatedAt = new Date();
    if (update.avgEntryPrice !== undefined) position.avgEntryPrice = update.avgEntryPrice;

    return this.repo.save(position);
  }

  async findByUser(userId: string): Promise<Position[]> {
    return this.repo.find({ where: { userId } });
  }

  async findOne(userId: string, symbol: string): Promise<Position | null> {
    return this.repo.findOne({ where: { userId, symbol } });
  }

  async remove(userId: string, symbol: string): Promise<void> {
    await this.repo.delete({ userId, symbol });
  }
}
