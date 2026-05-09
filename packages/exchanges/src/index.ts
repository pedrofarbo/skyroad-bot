export type {
  ExchangeAdapter,
  ExchangeStatus,
  Balance,
  PlaceOrderParams,
  PlaceOrderResult,
  CandleHandler,
} from './interfaces/exchange-adapter.interface';
export { BinanceAdapter } from './adapters/binance/binance.adapter';
export { BinanceWebSocketManager } from './adapters/binance/binance-ws';
export type { BinanceAdapterConfig } from './adapters/binance/binance.adapter';
export { PaperAdapter } from './adapters/paper/paper.adapter';
export { PaperState, DEFAULT_PAPER_BALANCE, calcFee, calcFillPrice } from './adapters/paper/paper-state';
export type { PaperBalance, PaperOrder, PaperOrderStatus } from './adapters/paper/paper-state';
