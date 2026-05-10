import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Strategy } from '@skyroad/db';

export interface CreateStrategyDto {
  userId: string;
  name: string;
  type: string;
  symbol: string;
  timeframe: string;
  params?: Record<string, unknown>;
  isPaper?: boolean;
}

@Injectable()
export class StrategiesService {
  constructor(
    @InjectRepository(Strategy)
    private readonly repo: Repository<Strategy>,
  ) {}

  async create(dto: CreateStrategyDto): Promise<Strategy> {
    const strategy = this.repo.create({
      userId: dto.userId,
      name: dto.name,
      type: dto.type,
      symbol: dto.symbol,
      timeframe: dto.timeframe,
      params: dto.params ?? {},
      isActive: false,
      isPaper: dto.isPaper ?? true,
    });
    return this.repo.save(strategy);
  }

  async toggle(id: string, userId: string): Promise<Strategy> {
    const strategy = await this.repo.findOne({ where: { id, userId } });
    if (!strategy) throw new NotFoundException(`Strategy ${id} not found`);
    strategy.isActive = !strategy.isActive;
    return this.repo.save(strategy);
  }

  async findByUser(userId: string): Promise<Strategy[]> {
    return this.repo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async findActive(): Promise<Strategy[]> {
    return this.repo.find({ where: { isActive: true } });
  }

  async findById(id: string): Promise<Strategy | null> {
    return this.repo.findOne({ where: { id } });
  }

  async update(
    id: string,
    userId: string,
    dto: { name?: string; type?: string; symbol?: string; timeframe?: string; params?: Record<string, unknown> },
  ): Promise<Strategy> {
    const strategy = await this.repo.findOne({ where: { id, userId } });
    if (!strategy) throw new NotFoundException(`Strategy ${id} not found`);
    Object.assign(strategy, dto);
    return this.repo.save(strategy);
  }

  async remove(id: string, userId: string): Promise<void> {
    const strategy = await this.repo.findOne({ where: { id, userId } });
    if (!strategy) throw new NotFoundException(`Strategy ${id} not found`);
    await this.repo.remove(strategy);
  }
}
