export type TradeSide = 'LONG' | 'SHORT';
export type TradeStatus = 'OPEN' | 'CLOSED' | 'ERROR';
export type ExitReason = 'TP' | 'SL' | 'MANUAL' | 'TRAILING' | 'TIMEOUT' | 'CIRCUIT_BREAKER';

export interface Trade {
  id?: string;
  strategyId: string;
  symbol: string;
  side: TradeSide;
  entryOrderId?: string;
  exitOrderId?: string;
  entryPrice?: number;
  exitPrice?: number;
  quantity?: number;
  stopLoss?: number;
  takeProfit?: number;
  pnl?: number;
  pnlPct?: number;
  feesTotal: number;
  status: TradeStatus;
  exitReason?: ExitReason;
  isPaper: boolean;
  openedAt?: Date;
  closedAt?: Date;
}
