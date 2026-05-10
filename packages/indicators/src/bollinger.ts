import { BollingerBands } from 'technicalindicators';

export interface BBResult {
  upper: number;
  middle: number;
  lower: number;
}

export function computeBollingerBands(values: number[], period = 20, stdDev = 2): BBResult[] {
  return BollingerBands.calculate({ period, values, stdDev }) as BBResult[];
}
