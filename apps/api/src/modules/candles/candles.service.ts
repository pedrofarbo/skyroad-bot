import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { InjectRedis } from '../market-data/redis.provider';
import type { Redis } from 'ioredis';
import { Candle } from '@skyroad/db';
import type { Candle as CandleType, SupportedSymbol, Timeframe } from '@skyroad/core';
import { REDIS_KEYS } from '@skyroad/core';

const REDIS_CANDLE_LIST_SIZE = 500;

@Injectable()
export class CandlesService {
  private readonly logger = new Logger(CandlesService.name);

  constructor(
    @InjectRepository(Candle)
    private readonly repo: Repository<Candle>,
    @InjectRedis()
    private readonly redis: Redis,
  ) {}

  async upsertCandle(candle: CandleType): Promise<void> {
    const values: Partial<Candle> = {
      symbol: candle.symbol,
      timeframe: candle.timeframe,
      openTime: candle.openTime,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
    };
    if (candle.closeTime) values.closeTime = candle.closeTime;

    await this.repo
      .createQueryBuilder()
      .insert()
      .into(Candle)
      .values(values as Candle)
      .orUpdate(['open', 'high', 'low', 'close', 'volume', 'close_time'], [
        'symbol',
        'timeframe',
        'open_time',
      ])
      .execute();

    await this.cacheCandle(candle);
    await this.publishCandle(candle);
  }

  private async cacheCandle(candle: CandleType): Promise<void> {
    const key = REDIS_KEYS.candlesLatest(candle.symbol, candle.timeframe);
    const serialized = JSON.stringify(candle);
    const pipeline = this.redis.pipeline();
    pipeline.lpush(key, serialized);
    pipeline.ltrim(key, 0, REDIS_CANDLE_LIST_SIZE - 1);
    await pipeline.exec();
  }

  private async publishCandle(candle: CandleType): Promise<void> {
    const channel = REDIS_KEYS.candlesChannel(candle.symbol, candle.timeframe);
    await this.redis.publish(channel, JSON.stringify(candle));
  }

  async getLatestCandles(
    symbol: SupportedSymbol,
    timeframe: Timeframe,
    limit = 200,
  ): Promise<CandleType[]> {
    const key = REDIS_KEYS.candlesLatest(symbol, timeframe);
    const cached = await this.redis.lrange(key, 0, limit - 1);
    if (cached.length >= limit) {
      return cached.map((c) => JSON.parse(c) as CandleType);
    }

    // fallback to DB
    const rows = await this.repo.find({
      where: { symbol, timeframe },
      order: { openTime: 'DESC' },
      take: limit,
    });
    return rows.reverse().map((r) => {
      const c: CandleType = {
        symbol: r.symbol,
        timeframe: r.timeframe as Timeframe,
        openTime: r.openTime,
        open: Number(r.open),
        high: Number(r.high),
        low: Number(r.low),
        close: Number(r.close),
        volume: Number(r.volume),
        isClosed: true,
      };
      if (r.closeTime) c.closeTime = r.closeTime;
      return c;
    });
  }
}
