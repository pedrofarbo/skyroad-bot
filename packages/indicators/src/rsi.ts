import { RSI } from 'technicalindicators';

/**
 * Computes Relative Strength Index.
 * Returns an array shorter than input by period.
 */
export function computeRSI(values: number[], period: number): number[] {
  return RSI.calculate({ period, values });
}
