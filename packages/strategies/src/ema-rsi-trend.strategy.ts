import type { Candle, Signal } from '@skyroad/core';
import { computeEMA, computeATR, computeRSI, crossedAbove2, sma } from '@skyroad/indicators';
import type { StrategyContext } from './base.strategy';
import { BaseStrategy } from './base.strategy';

export interface EMARSITrendParams {
  emaFast: number;    // default 9
  emaSlow: number;    // default 21
  emaTrend: number;   // default 50
  rsiPeriod: number;  // default 14
  rsiLow: number;     // default 40
  rsiHigh: number;    // default 70
  atrPeriod: number;  // default 14
  atrSlMult: number;  // default 1.5
  atrTpMult: number;  // default 3.0
  volMaPeriod: number; // default 20
}

const DEFAULT_PARAMS: EMARSITrendParams = {
  emaFast: 9,
  emaSlow: 21,
  emaTrend: 50,
  rsiPeriod: 14,
  rsiLow: 40,
  rsiHigh: 70,
  atrPeriod: 14,
  atrSlMult: 1.5,
  atrTpMult: 3.0,
  volMaPeriod: 20,
};

export class EMARSITrendStrategy extends BaseStrategy {
  readonly name = 'EMARSITrend';
  readonly requiredCandles = 60;

  private readonly p: EMARSITrendParams;

  constructor(params: Partial<EMARSITrendParams> = {}) {
    super();
    this.p = { ...DEFAULT_PARAMS, ...params };
  }

  onCandle(candle: Candle, context: StrategyContext): Signal | null {
    const candles = [...context.candles, candle];
    if (candles.length < this.requiredCandles) {
      this.lastDecisionReason = `Aguardando candles (${candles.length}/${this.requiredCandles})`;
      return null;
    }

    const closes = candles.map((c) => c.close);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const volumes = candles.map((c) => c.volume);

    const emaFast = computeEMA(closes, this.p.emaFast);
    const emaSlow = computeEMA(closes, this.p.emaSlow);
    const emaTrend = computeEMA(closes, this.p.emaTrend);
    const rsi = computeRSI(closes, this.p.rsiPeriod);
    const atr = computeATR(highs, lows, closes, this.p.atrPeriod);

    const lastFast = emaFast[emaFast.length - 1];
    const prevFast = emaFast[emaFast.length - 2];
    const lastSlow = emaSlow[emaSlow.length - 1];
    const prevSlow = emaSlow[emaSlow.length - 2];
    const lastTrend = emaTrend[emaTrend.length - 1];
    const lastRsi = rsi[rsi.length - 1];
    const lastAtr = atr[atr.length - 1];

    if (
      lastFast === undefined ||
      prevFast === undefined ||
      lastSlow === undefined ||
      prevSlow === undefined ||
      lastTrend === undefined ||
      lastRsi === undefined ||
      lastAtr === undefined
    ) {
      this.lastDecisionReason = 'Indicadores insuficientes';
      return null;
    }

    this.lastIndicators = {
      ema9: lastFast,
      ema21: lastSlow,
      ema50: lastTrend,
      rsi: lastRsi,
      atr: lastAtr,
    };

    const emaCrossUp = crossedAbove2(prevFast, prevSlow, lastFast, lastSlow);
    if (!emaCrossUp) {
      this.lastDecisionReason = 'Sem cruzamento de EMA';
      return null;
    }

    if (lastRsi < this.p.rsiLow || lastRsi > this.p.rsiHigh) {
      this.lastDecisionReason = `RSI fora da zona (${lastRsi.toFixed(1)})`;
      return null;
    }

    if (candle.close <= lastTrend) {
      this.lastDecisionReason = 'Preço abaixo da EMA50';
      return null;
    }

    const recentVols = volumes.slice(-this.p.volMaPeriod);
    const avgVol = sma(recentVols);
    if (candle.volume <= avgVol) {
      this.lastDecisionReason = 'Volume insuficiente';
      return null;
    }

    const stopLoss = candle.close - lastAtr * this.p.atrSlMult;
    const takeProfit = candle.close + lastAtr * this.p.atrTpMult;

    this.lastDecisionReason = 'Sinal gerado';

    return {
      strategyId: '',
      symbol: candle.symbol,
      side: 'BUY',
      signalPrice: candle.close,
      stopLoss,
      takeProfit,
      confidence: this.calcConfidence(lastRsi, lastFast, lastSlow, lastTrend, candle.close),
      status: 'PENDING',
      metadata: {
        emaFast: lastFast,
        emaSlow: lastSlow,
        emaTrend: lastTrend,
        rsi: lastRsi,
        atr: lastAtr,
      },
    };
  }

  private calcConfidence(
    rsi: number,
    emaFast: number,
    emaSlow: number,
    emaTrend: number,
    price: number,
  ): number {
    let score = 50;
    score += 20 * (1 - Math.abs(rsi - 55) / 15);
    const spread = (emaFast - emaSlow) / emaSlow;
    score += Math.min(15, spread * 1000);
    const trendDist = (price - emaTrend) / emaTrend;
    score += Math.min(15, trendDist * 1000);
    return Math.min(100, Math.max(0, Math.round(score)));
  }
}
