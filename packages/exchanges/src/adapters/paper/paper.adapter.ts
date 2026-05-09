import type { Redis } from 'ioredis';
import type { Candle, SupportedSymbol, Timeframe } from '@skyroad/core';
import { REDIS_KEYS } from '@skyroad/core';
import type {
  Balance,
  CandleHandler,
  ExchangeAdapter,
  ExchangeStatus,
  PlaceOrderParams,
  PlaceOrderResult,
} from '../../interfaces/exchange-adapter.interface';
import {
  PaperState,
  calcFee,
  calcFillPrice,
  type PaperOrder,
} from './paper-state';

const SIMULATED_LATENCY_MS = 150;

export class PaperAdapter implements ExchangeAdapter {
  readonly exchange = 'paper';
  readonly isPaper = true;

  private state: PaperState;
  private candleSubscriber: Redis | null = null;
  private candleHandler: CandleHandler | null = null;
  private subscribedSymbols: SupportedSymbol[] = [];
  private subscribedTfs: Timeframe[] = [];

  constructor(
    private readonly redis: Redis,
    readonly userId: string,
  ) {
    this.state = new PaperState(redis, userId);
  }

  async connect(): Promise<void> {
    await this.state.getBalance(); // initializes default balance if needed
  }

  async disconnect(): Promise<void> {
    if (this.candleSubscriber) {
      await this.candleSubscriber.quit();
      this.candleSubscriber = null;
    }
  }

  getStatus(): ExchangeStatus {
    return {
      connected: true,
      exchange: this.exchange,
      isPaper: true,
      subscribedStreams: this.subscribedSymbols.flatMap((s) =>
        this.subscribedTfs.map((tf) => `${s}@kline_${tf}`),
      ),
    };
  }

  async getBalance(): Promise<Balance[]> {
    const bal = await this.state.getBalance();
    return Object.entries(bal)
      .filter(([, amount]) => amount > 0)
      .map(([asset, amount]) => ({
        asset,
        free: amount,
        locked: 0,
        total: amount,
      }));
  }

  async placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResult> {
    // Simulate network latency
    await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));

    const idempotencyKey = REDIS_KEYS.orderIdempotency(params.clientOrderId);
    const alreadyPlaced = await this.redis.set(idempotencyKey, '1', 'EX', 300, 'NX');
    if (!alreadyPlaced) {
      const existing = await this.state.getOrder(params.clientOrderId);
      if (existing) {
        return this.orderToResult(existing);
      }
    }

    const order: PaperOrder = {
      clientOrderId: params.clientOrderId,
      symbol: params.symbol,
      side: params.side,
      type: params.type,
      quantity: params.quantity,
      status: 'NEW',
      filledQuantity: 0,
      avgFillPrice: 0,
      fee: 0,
      feeAsset: 'USDT',
      createdAt: Date.now(),
    };
    if (params.price !== undefined) order.price = params.price;
    if (params.stopPrice !== undefined) order.stopPrice = params.stopPrice;

    // MARKET orders fill immediately at current price (approximated by last candle close)
    if (params.type === 'MARKET') {
      const lastPrice = await this.getLastPrice(params.symbol);
      if (lastPrice) {
        await this.fillOrder(order, lastPrice);
      } else {
        order.status = 'REJECTED';
      }
    }

    await this.state.saveOrder(order);
    return this.orderToResult(order);
  }

  async cancelOrder(symbol: SupportedSymbol, clientOrderId: string): Promise<void> {
    const order = await this.state.getOrder(clientOrderId);
    if (order && order.status === 'NEW') {
      order.status = 'CANCELED';
      await this.state.saveOrder(order);
    }
  }

  async subscribeKlines(
    symbols: SupportedSymbol[],
    timeframes: Timeframe[],
    handler: CandleHandler,
  ): Promise<void> {
    this.subscribedSymbols = symbols;
    this.subscribedTfs = timeframes;
    this.candleHandler = handler;

    // Create a dedicated Redis subscriber connection
    this.candleSubscriber = this.redis.duplicate();

    const channels = symbols.flatMap((s) =>
      timeframes.map((tf) => REDIS_KEYS.candlesChannel(s, tf)),
    );

    await this.candleSubscriber.subscribe(...channels);

    this.candleSubscriber.on('message', (_channel: string, message: string) => {
      try {
        const candle = JSON.parse(message) as Candle;
        void this.processCandle(candle);
        void handler(candle);
      } catch {
        // malformed message
      }
    });
  }

  unsubscribeKlines(): void {
    void this.candleSubscriber?.quit();
    this.candleSubscriber = null;
    this.candleHandler = null;
  }

  /**
   * Fill model: LIMIT and STOP_LOSS_LIMIT orders are checked on each closed candle.
   * A LIMIT BUY fills if candle.low <= price (next-candle-open fill to avoid look-ahead).
   * A STOP_LOSS_LIMIT fills if candle.low <= stopPrice.
   */
  private async processCandle(candle: Candle): Promise<void> {
    const openOrders = await this.state.getOpenOrders();
    const relevantOrders = openOrders.filter((o) => o.symbol === candle.symbol);
    if (relevantOrders.length === 0) return;

    for (const order of relevantOrders) {
      let triggered = false;
      let fillPrice = candle.open; // fill at next candle open

      if (order.type === 'LIMIT') {
        if (order.side === 'BUY' && order.price && candle.low <= order.price) {
          triggered = true;
          fillPrice = Math.min(candle.open, order.price);
        } else if (order.side === 'SELL' && order.price && candle.high >= order.price) {
          triggered = true;
          fillPrice = Math.max(candle.open, order.price);
        }
      } else if (order.type === 'STOP_LOSS_LIMIT') {
        if (order.side === 'SELL' && order.stopPrice && candle.low <= order.stopPrice) {
          triggered = true;
          fillPrice = order.price
            ? Math.max(candle.open, order.price)
            : candle.open;
        }
      }

      if (triggered) {
        await this.fillOrder(order, fillPrice);
        await this.state.saveOrder(order);
      }
    }
  }

  private async fillOrder(order: PaperOrder, rawFillPrice: number): Promise<void> {
    const fillPrice = calcFillPrice(order.side, rawFillPrice);
    const fee = calcFee(order.quantity, fillPrice);

    const balance = await this.state.getBalance();
    const [base, quote] = this.parseSymbol(order.symbol);

    if (order.side === 'BUY') {
      const cost = order.quantity * fillPrice + fee;
      if ((balance[quote] ?? 0) < cost) {
        order.status = 'REJECTED';
        return;
      }
      balance[quote] = (balance[quote] ?? 0) - cost;
      balance[base] = (balance[base] ?? 0) + order.quantity;
    } else {
      if ((balance[base] ?? 0) < order.quantity) {
        order.status = 'REJECTED';
        return;
      }
      const proceeds = order.quantity * fillPrice - fee;
      balance[base] = (balance[base] ?? 0) - order.quantity;
      balance[quote] = (balance[quote] ?? 0) + proceeds;
    }

    order.status = 'FILLED';
    order.filledQuantity = order.quantity;
    order.avgFillPrice = fillPrice;
    order.fee = fee;
    order.feeAsset = quote;

    await this.state.setBalance(balance);
  }

  private async getLastPrice(symbol: string): Promise<number | null> {
    const key = REDIS_KEYS.candlesLatest(symbol, '1m');
    const [latest] = await this.redis.lrange(key, 0, 0);
    if (!latest) return null;
    const candle = JSON.parse(latest) as Candle;
    return candle.close;
  }

  private parseSymbol(symbol: string): [string, string] {
    // e.g. BTCUSDT → ['BTC', 'USDT'], PAXGUSDT → ['PAXG', 'USDT']
    if (symbol.endsWith('USDT')) return [symbol.slice(0, -4), 'USDT'];
    if (symbol.endsWith('BTC')) return [symbol.slice(0, -3), 'BTC'];
    return [symbol, 'USDT'];
  }

  private orderToResult(order: PaperOrder): PlaceOrderResult {
    return {
      exchangeOrderId: `paper_${order.clientOrderId}`,
      clientOrderId: order.clientOrderId,
      status: order.status,
      filledQuantity: order.filledQuantity,
      avgFillPrice: order.avgFillPrice,
      fee: order.fee,
      feeAsset: order.feeAsset,
      raw: order,
    };
  }
}
