import type { Candle, Signal } from '@skyroad/core';
import { computeMACD, computeEMA, computeRSI, computeATR } from '@skyroad/indicators';
import type { StrategyContext } from './base.strategy';
import { BaseStrategy } from './base.strategy';

export interface MACDMomentumParams {
  macdFast: number;    // default 12
  macdSlow: number;    // default 26
  macdSignal: number;  // default 9
  emaTrend: number;    // default 50  — price must be above this to buy
  rsiPeriod: number;   // default 14
  rsiMin: number;      // default 45  — not weak
  rsiMax: number;      // default 70  — not overbought
  atrPeriod: number;   // default 14
  atrSlMult: number;   // default 1.5
  atrTpMult: number;   // default 3.0
}

const DEFAULT_PARAMS: MACDMomentumParams = {
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  emaTrend: 50,
  rsiPeriod: 14,
  rsiMin: 45,
  rsiMax: 70,
  atrPeriod: 14,
  atrSlMult: 1.5,
  atrTpMult: 3.0,
};

export class MACDMomentumStrategy extends BaseStrategy {
  readonly name = 'MACDMomentum';
  readonly requiredCandles = 60;

  private readonly p: MACDMomentumParams;

  constructor(params: Partial<MACDMomentumParams> = {}) {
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

    const macdSeries = computeMACD(closes, this.p.macdFast, this.p.macdSlow, this.p.macdSignal);
    const emaTrend = computeEMA(closes, this.p.emaTrend);
    const rsi = computeRSI(closes, this.p.rsiPeriod);
    const atr = computeATR(highs, lows, closes, this.p.atrPeriod);

    const lastMACD = macdSeries[macdSeries.length - 1];
    const prevMACD = macdSeries[macdSeries.length - 2];
    const lastTrend = emaTrend[emaTrend.length - 1];
    const lastRsi = rsi[rsi.length - 1];
    const lastAtr = atr[atr.length - 1];

    if (
      !lastMACD || !prevMACD ||
      lastMACD.MACD === undefined || lastMACD.signal === undefined || lastMACD.histogram === undefined ||
      prevMACD.MACD === undefined || prevMACD.signal === undefined ||
      lastTrend === undefined || lastRsi === undefined || lastAtr === undefined
    ) {
      this.lastDecisionReason = 'Indicadores insuficientes';
      return null;
    }

    this.lastIndicators = {
      macd: lastMACD.MACD,
      macdSignal: lastMACD.signal,
      macdHist: lastMACD.histogram,
      emaTrend: lastTrend,
      rsi: lastRsi,
      atr: lastAtr,
    };

    // MACD line crossed above signal line on this candle
    const macdCrossUp = prevMACD.MACD < prevMACD.signal && lastMACD.MACD >= lastMACD.signal;
    if (!macdCrossUp) {
      this.lastDecisionReason = 'Sem cruzamento de MACD';
      return null;
    }

    // Histogram must be positive (momentum confirmed)
    if (lastMACD.histogram <= 0) {
      this.lastDecisionReason = 'Histograma MACD negativo';
      return null;
    }

    // Price above trend EMA
    if (candle.close <= lastTrend) {
      this.lastDecisionReason = `Preço abaixo da EMA${this.p.emaTrend}`;
      return null;
    }

    // RSI in momentum zone
    if (lastRsi < this.p.rsiMin || lastRsi > this.p.rsiMax) {
      this.lastDecisionReason = `RSI fora da zona de momentum (${lastRsi.toFixed(1)})`;
      return null;
    }

    const stopLoss = candle.close - lastAtr * this.p.atrSlMult;
    const takeProfit = candle.close + lastAtr * this.p.atrTpMult;

    this.lastDecisionReason = 'Sinal gerado';

    const macdStrength = Math.abs(lastMACD.MACD - lastMACD.signal);
    const confidence = Math.min(100, Math.max(0, Math.round(
      50
      + Math.min(20, macdStrength * 100)  // stronger MACD cross = higher confidence
      + (lastRsi - 45) * 0.5,             // higher RSI in zone = more momentum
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
        macd: lastMACD.MACD,
        macdSignal: lastMACD.signal,
        macdHistogram: lastMACD.histogram,
        emaTrend: lastTrend,
        rsi: lastRsi,
        atr: lastAtr,
      },
    };
  }
}
