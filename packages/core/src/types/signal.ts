export type SignalSide = 'BUY' | 'SELL';
export type SignalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED';

export interface Signal {
  id?: string;
  strategyId: string;
  symbol: string;
  side: SignalSide;
  signalPrice: number;
  stopLoss: number;
  takeProfit: number;
  confidence?: number;
  status: SignalStatus;
  rejectionReason?: string;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
}

export interface RiskDecision {
  approved: boolean;
  reason?: string;
  signal?: Signal & { size: number; riskAmount: number };
}
