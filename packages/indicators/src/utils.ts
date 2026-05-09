/** Returns true if series crossed above threshold on the last bar (prev < threshold, curr >= threshold). */
export function crossedAbove(prev: number | undefined, curr: number | undefined, threshold: number): boolean {
  if (prev === undefined || curr === undefined) return false;
  return prev < threshold && curr >= threshold;
}

/** Returns true if two EMA series crossed: ema1 crossed above ema2 on the last bar. */
export function crossedAbove2(prevA: number | undefined, prevB: number | undefined, currA: number | undefined, currB: number | undefined): boolean {
  if (prevA === undefined || prevB === undefined || currA === undefined || currB === undefined) return false;
  return prevA < prevB && currA >= currB;
}

/** Returns true if series crossed below threshold on the last bar. */
export function crossedBelow(prev: number | undefined, curr: number | undefined, threshold: number): boolean {
  if (prev === undefined || curr === undefined) return false;
  return prev > threshold && curr <= threshold;
}

/** Simple arithmetic mean. */
export function sma(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
