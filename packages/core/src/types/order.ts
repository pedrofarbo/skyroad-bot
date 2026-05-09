export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'MARKET' | 'LIMIT' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'STOP_LOSS_LIMIT';
export type OrderStatus =
  | 'NEW'
  | 'FILLED'
  | 'PARTIALLY_FILLED'
  | 'CANCELED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'ERROR';

export interface Order {
  id?: string;
  signalId?: string;
  clientOrderId: string;
  exchangeOrderId?: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  status: OrderStatus;
  price?: number;
  quantity: number;
  filledQuantity: number;
  avgFillPrice?: number;
  fee: number;
  feeAsset?: string;
  isPaper: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
