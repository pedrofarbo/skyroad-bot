import type { Candle, SupportedSymbol, Timeframe } from '@skyroad/core';

export interface Balance {
  asset: string;
  free: number;
  locked: number;
  total: number;
}

export interface PlaceOrderParams {
  symbol: SupportedSymbol;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP_LOSS_LIMIT';
  quantity: number;
  price?: number;
  stopPrice?: number;
  clientOrderId: string;
}

export interface PlaceOrderResult {
  exchangeOrderId: string;
  clientOrderId: string;
  status: string;
  filledQuantity: number;
  avgFillPrice: number;
  fee: number;
  feeAsset: string;
  raw: unknown;
}

export interface ExchangeStatus {
  connected: boolean;
  exchange: string;
  isPaper: boolean;
  subscribedStreams: string[];
  lastHeartbeat?: Date;
  latencyMs?: number;
}

export type CandleHandler = (candle: Candle) => void | Promise<void>;

export interface ExchangeAdapter {
  readonly exchange: string;
  readonly isPaper: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  getStatus(): ExchangeStatus;

  getBalance(): Promise<Balance[]>;

  placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResult>;
  cancelOrder(symbol: SupportedSymbol, orderId: string): Promise<void>;

  subscribeKlines(
    symbols: SupportedSymbol[],
    timeframes: Timeframe[],
    handler: CandleHandler,
  ): Promise<void>;
  unsubscribeKlines(): void;
}
