export const SUPPORTED_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'PAXGUSDT'] as const;
export type SupportedSymbol = (typeof SUPPORTED_SYMBOLS)[number];

export const SUPPORTED_TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] as const;

export const REDIS_KEYS = {
  systemHalt: 'system:halt',
  candlesLatest: (symbol: string, tf: string) => `candles:${symbol}:${tf}:latest`,
  candlesChannel: (symbol: string, tf: string) => `candles:${symbol}:${tf}`,
  equity: (userId: string) => `equity:${userId}`,
  paperBalance: (userId: string) => `paper:balance:${userId}`,
  paperOrders: (userId: string) => `paper:orders:${userId}`,
  riskDailyPnl: (userId: string) => `risk:daily_pnl:${userId}`,
  riskTradesToday: (userId: string) => `risk:trades_today:${userId}`,
  riskConsecLosses: (userId: string) => `risk:consecutive_losses:${userId}`,
  riskLastTrade: (userId: string) => `risk:last_trade:${userId}`,
  orderIdempotency: (clientOrderId: string) => `order:idempotency:${clientOrderId}`,
  strategyLock: (strategyId: string) => `lock:strategy:${strategyId}`,
} as const;

export const QUEUE_NAMES = {
  signals: 'signals',
  orders: 'orders',
  notifications: 'notifications',
  backtests: 'backtests',
} as const;
