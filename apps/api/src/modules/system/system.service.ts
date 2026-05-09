import { Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_KEYS } from '@skyroad/core';
import { InjectRedis } from '../market-data/redis.provider';

@Injectable()
export class SystemService {
  private readonly logger = new Logger(SystemService.name);

  constructor(
    @InjectRedis()
    private readonly redis: Redis,
  ) {}

  async halt(): Promise<void> {
    await this.redis.set(REDIS_KEYS.systemHalt, '1');
    this.logger.warn('SYSTEM HALTED — all trading stopped');
  }

  async resume(): Promise<void> {
    await this.redis.del(REDIS_KEYS.systemHalt);
    this.logger.log('System resumed');
  }

  async isHalted(): Promise<boolean> {
    const val = await this.redis.get(REDIS_KEYS.systemHalt);
    return val === '1';
  }

  async getStatus(): Promise<{ halted: boolean; redisOk: boolean; uptime: number }> {
    let redisOk = true;
    try {
      await this.redis.ping();
    } catch {
      redisOk = false;
    }
    return {
      halted: await this.isHalted(),
      redisOk,
      uptime: Math.floor(process.uptime()),
    };
  }
}
