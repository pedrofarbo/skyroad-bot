import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { Candle } from '@skyroad/core';
import { REDIS_KEYS, SUPPORTED_SYMBOLS } from '@skyroad/core';
import { EMARSITrendStrategy } from '@skyroad/strategies';
import type { BaseStrategy } from '@skyroad/strategies';
import { InjectRedis } from '../market-data/redis.provider';
import { StrategiesService } from '../strategies/strategies.service';
import { SignalsService } from '../signals/signals.service';
import { RiskService } from '../risk/risk.service';
import type { Strategy } from '@skyroad/db';

@Injectable()
export class StrategyEngineService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StrategyEngineService.name);
  private subscriber: Redis | null = null;

  // Cache of strategy instances by DB strategy id
  private readonly instances = new Map<string, BaseStrategy>();

  // Rolling candle cache: symbol:timeframe → last N candles
  private readonly candleCache = new Map<string, Candle[]>();
  private readonly CACHE_SIZE = 100;

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly strategiesService: StrategiesService,
    private readonly signalsService: SignalsService,
    private readonly riskService: RiskService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.subscriber = this.redis.duplicate();

    const channels = SUPPORTED_SYMBOLS.flatMap((s) =>
      (['15m'] as const).map((tf) => REDIS_KEYS.candlesChannel(s, tf)),
    );

    await this.subscriber.subscribe(...channels);
    this.subscriber.on('message', (_ch: string, msg: string) => {
      try {
        const candle = JSON.parse(msg) as Candle;
        void this.handleCandle(candle);
      } catch {
        // malformed message
      }
    });

    this.logger.log('Strategy engine started (listening on 15m candles)');
  }

  async onModuleDestroy(): Promise<void> {
    await this.subscriber?.quit();
  }

  private async handleCandle(candle: Candle): Promise<void> {
    const isHalted = await this.redis.get(REDIS_KEYS.systemHalt);
    if (isHalted) return;

    // Update rolling cache
    const key = `${candle.symbol}:${candle.timeframe}`;
    const cache = this.candleCache.get(key) ?? [];
    cache.push(candle);
    if (cache.length > this.CACHE_SIZE) cache.shift();
    this.candleCache.set(key, cache);

    // Load active strategies for this symbol+timeframe
    const strategies = await this.strategiesService.findActive();
    const matching = strategies.filter(
      (s) => s.symbol === candle.symbol && s.timeframe === candle.timeframe,
    );
    if (matching.length === 0) return;

    // History: all cached candles except the current one (passed separately)
    const history = cache.slice(0, -1);

    for (const strategyRecord of matching) {
      await this.runStrategy(strategyRecord, candle, history);
    }
  }

  private async runStrategy(
    record: Strategy,
    candle: Candle,
    history: Candle[],
  ): Promise<void> {
    const instance = this.getOrCreateInstance(record);
    if (!instance) return;

    try {
      const signal = instance.onCandle(candle, { candles: history });
      if (!signal) return;

      // Run signal through risk engine before persisting
      const decision = await this.riskService.validateSignal(
        {
          userId: record.userId,
          strategyId: record.id,
          symbol: signal.symbol,
          side: signal.side,
          signalPrice: signal.signalPrice,
          stopLoss: signal.stopLoss,
          takeProfit: signal.takeProfit,
        },
        record.userId,
      );

      const createDto: Parameters<typeof this.signalsService.create>[0] = {
        strategyId: record.id,
        userId: record.userId,
        symbol: signal.symbol,
        side: signal.side,
        signalPrice: signal.signalPrice,
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
        status: decision.approved ? 'PENDING' : 'REJECTED',
      };
      if (signal.confidence !== undefined) createDto.confidence = signal.confidence;
      if (signal.metadata) createDto.metadata = signal.metadata;
      if (!decision.approved && decision.reason) createDto.rejectionReason = decision.reason;

      const saved = await this.signalsService.create(createDto);

      if (decision.approved) {
        this.logger.log(
          {
            signalId: saved.id,
            strategyId: record.id,
            symbol: signal.symbol,
            side: signal.side,
            price: signal.signalPrice,
            sl: signal.stopLoss,
            tp: signal.takeProfit,
            positionSizeUsdt: decision.positionSizeUsdt,
          },
          'Signal approved',
        );
      } else {
        this.logger.log(
          { signalId: saved.id, strategyId: record.id, reason: decision.reason },
          'Signal rejected by risk engine',
        );
      }
    } catch (err) {
      this.logger.error({ strategyId: record.id, err }, 'Strategy execution error');
    }
  }

  private getOrCreateInstance(record: Strategy): BaseStrategy | null {
    if (this.instances.has(record.id)) {
      return this.instances.get(record.id)!;
    }

    let instance: BaseStrategy | null = null;

    if (record.type === 'EMARSITrend') {
      instance = new EMARSITrendStrategy(record.params as Record<string, number>);
    }

    if (instance) {
      this.instances.set(record.id, instance);
    } else {
      this.logger.warn({ type: record.type }, 'Unknown strategy type');
    }

    return instance;
  }
}
