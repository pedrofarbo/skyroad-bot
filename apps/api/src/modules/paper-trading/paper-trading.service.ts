import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRedis } from '../../common/redis/redis.provider';
import type { Redis } from 'ioredis';
import type { Candle } from '@skyroad/core';
import { REDIS_KEYS, SUPPORTED_SYMBOLS } from '@skyroad/core';
import type { SupportedSymbol } from '@skyroad/core';
import { OrdersService } from '../orders/orders.service';
import { TradesService } from '../trades/trades.service';
import { PositionsService } from '../positions/positions.service';
import { RiskService } from '../risk/risk.service';
import { SignalsService } from '../signals/signals.service';
import type { Order } from '@skyroad/db';

const PAPER_FEE_RATE = 0.001;
const SLIPPAGE_BPS = 5;
const SLIPPAGE_FACTOR = SLIPPAGE_BPS / 10_000;

function calcFillPrice(side: 'BUY' | 'SELL', rawPrice: number): number {
  const slip = rawPrice * SLIPPAGE_FACTOR;
  return side === 'BUY' ? rawPrice + slip : rawPrice - slip;
}

@Injectable()
export class PaperTradingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaperTradingService.name);
  private subscriber: Redis | null = null;

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly ordersService: OrdersService,
    private readonly tradesService: TradesService,
    private readonly positionsService: PositionsService,
    private readonly riskService: RiskService,
    private readonly signalsService: SignalsService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.subscriber = this.redis.duplicate();

    const channels = SUPPORTED_SYMBOLS.flatMap((s) =>
      (['1m', '15m', '1h', '4h'] as const).map((tf) => REDIS_KEYS.candlesChannel(s, tf)),
    );

    await this.subscriber.subscribe(...channels);
    this.subscriber.on('message', (_channel: string, message: string) => {
      try {
        const candle = JSON.parse(message) as Candle;
        void this.processCandle(candle);
      } catch {
        // malformed message
      }
    });

    this.logger.log('Paper trading execution service started');
  }

  async onModuleDestroy(): Promise<void> {
    await this.subscriber?.quit();
  }

  private async processCandle(candle: Candle): Promise<void> {
    if (candle.timeframe !== '1m') return;

    const isHalted = await this.redis.get(REDIS_KEYS.systemHalt);
    if (isHalted) return;

    const orders = await this.findNewPaperOrdersForSymbol(candle.symbol);
    if (orders.length === 0) return;

    for (const order of orders) {
      await this.tryFillOrder(order, candle);
    }
  }

  private async tryFillOrder(order: Order, candle: Candle): Promise<void> {
    let triggered = false;
    let rawFillPrice = candle.open;

    const side = order.side as 'BUY' | 'SELL';
    const orderType = order.type as 'MARKET' | 'LIMIT' | 'STOP_LOSS_LIMIT';
    const orderPrice = order.price ? Number(order.price) : undefined;
    const stopPrice = order.stopPrice ? Number(order.stopPrice) : undefined;

    if (orderType === 'MARKET') {
      triggered = true;
      rawFillPrice = candle.open;
    } else if (orderType === 'LIMIT') {
      if (side === 'BUY' && orderPrice && candle.low <= orderPrice) {
        triggered = true;
        rawFillPrice = Math.min(candle.open, orderPrice);
      } else if (side === 'SELL' && orderPrice && candle.high >= orderPrice) {
        triggered = true;
        rawFillPrice = Math.max(candle.open, orderPrice);
      }
    } else if (orderType === 'STOP_LOSS_LIMIT') {
      if (side === 'SELL' && stopPrice && candle.low <= stopPrice) {
        triggered = true;
        rawFillPrice = orderPrice ? Math.max(candle.open, orderPrice) : candle.open;
      }
    }

    if (!triggered) return;

    const fillPrice = calcFillPrice(side, rawFillPrice);
    const qty = Number(order.quantity);
    const fee = qty * fillPrice * PAPER_FEE_RATE;

    await this.ordersService.updateStatus(order.clientOrderId, {
      status: 'FILLED',
      exchangeOrderId: `paper_${order.clientOrderId}`,
      filledQuantity: qty,
      avgFillPrice: fillPrice,
      fee,
      feeAsset: 'USDT',
    });

    if (side === 'BUY') {
      await this.handleBuyFill(order, fillPrice, qty, fee);
    } else {
      await this.handleSellFill(order, fillPrice, qty, fee);
    }
  }

  private async handleBuyFill(
    order: Order,
    fillPrice: number,
    qty: number,
    fee: number,
  ): Promise<void> {
    await this.tradesService.create({
      userId: order.userId,
      symbol: order.symbol,
      side: 'LONG',
      entryOrderId: order.id,
      entryPrice: fillPrice,
      quantity: qty,
      isPaper: true,
    });

    const existing = await this.positionsService.findOne(order.userId, order.symbol);
    const prevQty = existing ? Number(existing.quantity) : 0;
    const prevAvg = existing?.avgEntryPrice ? Number(existing.avgEntryPrice) : fillPrice;

    const newQty = prevQty + qty;
    const newAvg = (prevQty * prevAvg + qty * fillPrice) / newQty;

    await this.positionsService.upsert(order.userId, order.symbol, {
      quantity: newQty,
      avgEntryPrice: newAvg,
      unrealizedPnl: 0,
      isPaper: true,
    });

    // Place SL and TP exit orders based on the originating signal
    if (order.signalId) {
      await this.placeExitOrders(order, qty, order.signalId);
    }

    this.logger.log(
      { userId: order.userId, symbol: order.symbol, fillPrice, qty, fee },
      'Paper BUY filled',
    );
  }

  private async placeExitOrders(
    entryOrder: Order,
    qty: number,
    signalId: string,
  ): Promise<void> {
    const signal = await this.signalsService.findById(signalId);
    if (!signal) return;

    const sl = Number(signal.stopLoss);
    const tp = Number(signal.takeProfit);
    const symbol = entryOrder.symbol as SupportedSymbol;

    await this.ordersService.create({
      userId: entryOrder.userId,
      clientOrderId: `sl_${signalId}`,
      symbol,
      side: 'SELL',
      type: 'STOP_LOSS_LIMIT',
      quantity: qty,
      price: sl,
      stopPrice: sl,
      isPaper: true,
      signalId,
    });

    await this.ordersService.create({
      userId: entryOrder.userId,
      clientOrderId: `tp_${signalId}`,
      symbol,
      side: 'SELL',
      type: 'LIMIT',
      quantity: qty,
      price: tp,
      isPaper: true,
      signalId,
    });

    await this.signalsService.updateStatus(signalId, 'EXECUTED');

    this.logger.log(
      { signalId, sl, tp, qty },
      'Exit orders placed (SL + TP)',
    );
  }

  private async handleSellFill(
    order: Order,
    fillPrice: number,
    qty: number,
    fee: number,
  ): Promise<void> {
    const openTrades = await this.tradesService.findOpen(order.userId);
    const trade = openTrades.find(
      (t) => t.symbol === order.symbol && t.side === 'LONG',
    );

    if (trade) {
      const entryPrice = trade.entryPrice ? Number(trade.entryPrice) : fillPrice;
      const tradeQty = trade.quantity ? Number(trade.quantity) : qty;
      const pnl = (fillPrice - entryPrice) * tradeQty - fee;
      const pnlPct = ((fillPrice - entryPrice) / entryPrice) * 100;

      await this.tradesService.close(trade.id, {
        exitOrderId: order.id,
        exitPrice: fillPrice,
        pnl,
        pnlPct,
        feesTotal: fee,
        exitReason: order.clientOrderId.startsWith('sl_') ? 'SL' : 'TP',
      });

      await this.riskService.recordTrade(order.userId, pnl);
    }

    const position = await this.positionsService.findOne(order.userId, order.symbol);
    if (position) {
      const newQty = Math.max(0, Number(position.quantity) - qty);
      if (newQty <= 0) {
        await this.positionsService.remove(order.userId, order.symbol);
      } else {
        const sellUpsert: Parameters<typeof this.positionsService.upsert>[2] = {
          quantity: newQty,
          unrealizedPnl: 0,
          isPaper: true,
        };
        if (position.avgEntryPrice !== undefined) {
          sellUpsert.avgEntryPrice = Number(position.avgEntryPrice);
        }
        await this.positionsService.upsert(order.userId, order.symbol, sellUpsert);
      }
    }

    // Cancel the sibling exit order (OCO behaviour)
    if (order.signalId) {
      const isSL = order.clientOrderId.startsWith('sl_');
      const siblingId = isSL ? `tp_${order.signalId}` : `sl_${order.signalId}`;
      try {
        const sibling = await this.ordersService.findByClientOrderId(siblingId);
        if (sibling && sibling.status === 'NEW') {
          await this.ordersService.updateStatus(siblingId, { status: 'CANCELED' });
          this.logger.log({ siblingId }, 'Sibling exit order canceled (OCO)');
        }
      } catch {
        // sibling may not exist for legacy orders
      }
    }

    this.logger.log(
      { userId: order.userId, symbol: order.symbol, fillPrice, qty, fee },
      'Paper SELL filled',
    );
  }

  private async findNewPaperOrdersForSymbol(symbol: string): Promise<Order[]> {
    return this.ordersService.findNewPaperBySymbol(symbol);
  }
}
