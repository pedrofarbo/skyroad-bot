import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '../market-data/redis.provider';
import type { Redis } from 'ioredis';
import { RiskEngine, RedisRiskState } from '@skyroad/risk';
import type { RiskSignal, RiskDecision, RiskConfigWithEquity, IRedisClient } from '@skyroad/risk';
import { RiskConfigSchema, REDIS_KEYS } from '@skyroad/core';

// Default paper equity if not persisted in Redis
const DEFAULT_PAPER_EQUITY = 10_000;

@Injectable()
export class RiskService {
  private readonly logger = new Logger(RiskService.name);
  private readonly engine: RiskEngine;

  constructor(@InjectRedis() private readonly redis: Redis) {
    const state = new RedisRiskState(redis as unknown as IRedisClient);

    this.engine = new RiskEngine(
      state,
      async (reason: string) => {
        await this.redis.set(REDIS_KEYS.systemHalt, reason);
        this.logger.warn({ reason }, 'System halted by risk engine circuit breaker');
      },
      async (userId: string) => {
        const halt = await this.redis.get(REDIS_KEYS.systemHalt);
        return halt !== null;
      },
    );
  }

  async validateSignal(signal: RiskSignal, userId: string): Promise<RiskDecision> {
    const config = await this.buildConfig(userId);
    return this.engine.validateSignal(signal, config);
  }

  async recordTrade(userId: string, pnl: number): Promise<void> {
    const config = await this.buildConfig(userId);
    await this.engine.recordTrade(userId, pnl, config);
  }

  private async buildConfig(userId: string): Promise<RiskConfigWithEquity> {
    const equityStr = await this.redis.get(`paper:equity:${userId}`);
    const equity = equityStr ? parseFloat(equityStr) : DEFAULT_PAPER_EQUITY;
    const defaults = RiskConfigSchema.parse({});
    return { ...defaults, equity };
  }
}
