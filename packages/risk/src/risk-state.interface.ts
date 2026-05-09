export interface IRiskStateStore {
  getDailyPnl(userId: string): Promise<number>;
  getWeeklyPnl(userId: string): Promise<number>;
  getTotalPnl(userId: string): Promise<number>;
  getTradesToday(userId: string): Promise<number>;
  getConsecLosses(userId: string): Promise<number>;
  getLastLossMs(userId: string): Promise<number>;
  getLastWinMs(userId: string): Promise<number>;

  /** Atomically increments daily + weekly + total PnL */
  addPnl(userId: string, delta: number): Promise<void>;
  incrementTradesToday(userId: string): Promise<void>;
  setConsecLosses(userId: string, count: number): Promise<void>;
  setLastLossMs(userId: string, ts: number): Promise<void>;
  setLastWinMs(userId: string, ts: number): Promise<void>;
}
