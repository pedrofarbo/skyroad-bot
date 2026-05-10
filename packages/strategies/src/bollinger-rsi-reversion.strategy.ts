import type { Candle, Signal } from '@skyroad/core';
import { computeBollingerBands, computeRSI, computeATR, crossedBelow } from '@skyroad/indicators';
import type { StrategyContext } from './base.strategy';
import { BaseStrategy } from './base.strategy';

export interface BollingerRSIReversionParams {
  bbPeriod: number;    // default 20
  bbStdDev: number;    // default 2
  rsiPeriod: number;   // default 14
  rsiOversold: number; // default 35
  atrPeriod: number;   // default 14
  atrSlMult: number;   // default 1.0  — tight SL for mean reversion
  atrTpMult: number;   // default 2.0  — TP at ~middle band
}

const DEFAULT_PARAMS: BollingerRSIReversionParams = {
  bbPeriod: 20,
  bbStdDev: 2,
  rsiPeriod: 14,
  rsiOversold: 35,
  atrPeriod: 14,
  atrSlMult: 1.0,
  atrTpMult: 2.0,
};

export class BollingerRSIReversionStrategy extends BaseStrategy {
  readonly name = 'BollingerRSIReversion';
  readonly requiredCandles = 40;

  private readonly p: BollingerRSIReversionParams;

  constructor(params: Partial<BollingerRSIReversionParams> = {}) {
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

    const bb = computeBollingerBands(closes, this.p.bbPeriod, this.p.bbStdDev);
    const rsi = computeRSI(closes, this.p.rsiPeriod);
    const atr = computeATR(highs, lows, closes, this.p.atrPeriod);

    const lastBB = bb[bb.length - 1];
    const prevBB = bb[bb.length - 2];
    const lastRsi = rsi[rsi.length - 1];
    const lastAtr = atr[atr.length - 1];
    const prevClose = closes[closes.length - 2];

    if (!lastBB || !prevBB || lastRsi === undefined || lastAtr === undefined || prevClose === undefined) {
      this.lastDecisionReason = 'Indicadores insuficientes';
      return null;
    }

    this.lastIndicators = {
      bbUpper: lastBB.upper,
      bbMiddle: lastBB.middle,
      bbLower: lastBB.lower,
      rsi: lastRsi,
      atr: lastAtr,
    };

    // Price pierced below lower band on this candle (previous close was above)
    const piercedLower = crossedBelow(prevClose, candle.close, lastBB.lower);
    if (!piercedLower) {
      this.lastDecisionReason = `Preço acima da banda inferior (${lastBB.lower.toFixed(2)})`;
      return null;
    }

    if (lastRsi > this.p.rsiOversold) {
      this.lastDecisionReason = `RSI não sobrevendido (${lastRsi.toFixed(1)})`;
      return null;
    }

    const stopLoss = candle.close - lastAtr * this.p.atrSlMult;
    const takeProfit = lastBB.middle; // target: mean reversion to middle band

    this.lastDecisionReason = 'Sinal gerado';

    const riskReward = (takeProfit - candle.close) / (candle.close - stopLoss);
    const confidence = Math.min(100, Math.max(0, Math.round(
      50
      + (this.p.rsiOversold - lastRsi) * 1.2  // deeper oversold = higher confidence
      + Math.min(10, riskReward * 5),           // better R:R = higher confidence
    )));

    return {
      strategyId: '',
      symbol: candle.symbol,
      side: 'BUY',
      signalPrice: candle.close,
      stopLoss,
      takeProfit,
      confidence,
      status: 'PENDING',
      metadata: {
        bbUpper: lastBB.upper,
        bbMiddle: lastBB.middle,
        bbLower: lastBB.lower,
        rsi: lastRsi,
        atr: lastAtr,
      },
    };
  }
}
