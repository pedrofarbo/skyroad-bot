import type { SupportedSymbol, Timeframe } from '@skyroad/core';
import type {
  Balance,
  CandleHandler,
  ExchangeAdapter,
  ExchangeStatus,
  PlaceOrderParams,
  PlaceOrderResult,
} from '../../interfaces/exchange-adapter.interface';
import { BinanceWebSocketManager } from './binance-ws';

// ccxt supports both ESM and CJS — use dynamic import for compatibility
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ccxt = require('ccxt') as typeof import('ccxt');

export interface BinanceAdapterConfig {
  apiKey: string;
  apiSecret: string;
  testnet?: boolean;
}

export class BinanceAdapter implements ExchangeAdapter {
  readonly exchange = 'binance';
  readonly isPaper = false;

  private readonly client: InstanceType<typeof ccxt.binance>;
  private readonly wsManager = new BinanceWebSocketManager();
  private connected = false;

  constructor(private readonly config: BinanceAdapterConfig) {
    const isTestnet = config.testnet ?? true;
    this.client = new ccxt.binance({
      apiKey: config.apiKey,
      secret: config.apiSecret,
      options: {
        defaultType: 'spot',
        adjustForTimeDifference: true,
      },
    });

    if (isTestnet) {
      this.client.setSandboxMode(true);
    }

    this.wsManager.on('reconnecting', ({ attempt, delayMs }: { attempt: number; delayMs: number }) => {
      console.warn(`[BinanceAdapter] WS reconnecting attempt ${attempt} in ${delayMs}ms`);
    });

    this.wsManager.on('maxReconnectAttemptsReached', () => {
      console.error('[BinanceAdapter] Max WS reconnect attempts reached — giving up');
    });
  }

  async connect(): Promise<void> {
    await this.client.loadMarkets();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.wsManager.destroy();
    this.connected = false;
  }

  getStatus(): ExchangeStatus {
    const status: ExchangeStatus = {
      connected: this.connected && this.wsManager.isConnected,
      exchange: this.exchange,
      isPaper: this.isPaper,
      subscribedStreams: this.wsManager.subscribedStreams,
    };
    const hb = this.wsManager.lastHeartbeatAt;
    if (hb) status.lastHeartbeat = hb;
    return status;
  }

  async getBalance(): Promise<Balance[]> {
    const raw = await this.client.fetchBalance();
    const totals = raw['total'] as Record<string, number> | undefined;
    if (!totals) return [];
    return Object.entries(totals)
      .filter(([, total]) => total > 0)
      .map(([asset, total]) => ({
        asset,
        free: (raw['free'] as Record<string, number> | undefined)?.[asset] ?? 0,
        locked: (raw['used'] as Record<string, number> | undefined)?.[asset] ?? 0,
        total,
      }));
  }

  async placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResult> {
    const side = params.side.toLowerCase() as 'buy' | 'sell';
    const type = params.type.toLowerCase().replace(/_/g, '') as string;

    const order = await this.client.createOrder(
      params.symbol,
      type,
      side,
      params.quantity,
      params.price,
      {
        newClientOrderId: params.clientOrderId,
        stopPrice: params.stopPrice,
      },
    );

    const feeInfo = order.fee as { cost?: number; currency?: string } | undefined;
    const fee = feeInfo?.cost ?? 0;
    const feeAsset = feeInfo?.currency ?? 'BNB';

    return {
      exchangeOrderId: String(order.id),
      clientOrderId: params.clientOrderId,
      status: order.status ?? 'unknown',
      filledQuantity: order.filled ?? 0,
      avgFillPrice: order.average ?? order.price ?? 0,
      fee,
      feeAsset,
      raw: order,
    };
  }

  async cancelOrder(symbol: SupportedSymbol, orderId: string): Promise<void> {
    await this.client.cancelOrder(orderId, symbol);
  }

  async subscribeKlines(
    symbols: SupportedSymbol[],
    timeframes: Timeframe[],
    handler: CandleHandler,
  ): Promise<void> {
    this.wsManager.subscribe(symbols, timeframes, handler);
  }

  unsubscribeKlines(): void {
    this.wsManager.destroy();
  }
}
