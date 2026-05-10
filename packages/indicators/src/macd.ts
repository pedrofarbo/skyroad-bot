import { MACD } from 'technicalindicators';

export interface MACDResult {
  MACD: number | undefined;
  signal: number | undefined;
  histogram: number | undefined;
}

export function computeMACD(
  values: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): MACDResult[] {
  return MACD.calculate({
    values,
    fastPeriod,
    slowPeriod,
    signalPeriod,
    SimpleMAOscillator: false,
    SimpleMASignal: false,
  }) as MACDResult[];
}
