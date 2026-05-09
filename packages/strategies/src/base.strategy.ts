import type { Candle, Signal } from '@skyroad/core';

export interface StrategyContext {
  candles: Candle[];
}

export interface StrategyParams {
  [key: string]: unknown;
}

export abstract class BaseStrategy {
  abstract readonly name: string;
  abstract readonly requiredCandles: number;

  abstract onCandle(candle: Candle, context: StrategyContext): Signal | null;
}
