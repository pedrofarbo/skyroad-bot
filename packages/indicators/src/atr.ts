import { ATR } from 'technicalindicators';

/**
 * Computes Average True Range.
 * Returns an array shorter than input by period.
 */
export function computeATR(
  high: number[],
  low: number[],
  close: number[],
  period: number,
): number[] {
  return ATR.calculate({ period, high, low, close });
}
