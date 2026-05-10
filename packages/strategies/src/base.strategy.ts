import type { Candle, Signal } from '@skyroad/core';

export interface StrategyContext {
  candles: Candle[];
}

export interface StrategyParams {
  [key: string]: unknown;
}

export interface StrategyIndicators {
  [key: string]: number;
}

export abstract class BaseStrategy {
  abstract readonly name: string;
  abstract readonly requiredCandles: number;

  lastIndicators: StrategyIndicators | null = null;
  lastDecisionReason: string = 'Aguardando dados';

  abstract onCandle(candle: Candle, context: StrategyContext): Signal | null;
}
