import { EMA } from 'technicalindicators';

/**
 * Computes Exponential Moving Average.
 * Returns an array shorter than input by (period - 1).
 */
export function computeEMA(values: number[], period: number): number[] {
  return EMA.calculate({ period, values });
}
