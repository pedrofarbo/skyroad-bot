/**
 * Paper trading state stored in Redis.
 * Each user has an isolated paper balance and open orders.
 */

import type { Redis } from 'ioredis';
import { REDIS_KEYS } from '@skyroad/core';

export interface PaperBalance {
  [asset: string]: number;
}

export type PaperOrderStatus =
  | 'NEW'
  | 'FILLED'
  | 'PARTIALLY_FILLED'
  | 'CANCELED'
  | 'REJECTED'
  | 'ERROR';

export interface PaperOrder {
  clientOrderId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP_LOSS_LIMIT';
  quantity: number;
  price?: number;
  stopPrice?: number;
  status: PaperOrderStatus;
  filledQuantity: number;
  avgFillPrice: number;
  fee: number;
  feeAsset: string;
  createdAt: number;
}

export const DEFAULT_PAPER_BALANCE: PaperBalance = {
  USDT: 10_000,
  BTC: 0,
  ETH: 0,
  PAXG: 0,
};

const PAPER_FEE_RATE = 0.001;   // 0.1%
const PAPER_SLIPPAGE_BPS = 5;   // 5 basis points = 0.05%
const SLIPPAGE_FACTOR = PAPER_SLIPPAGE_BPS / 10_000;

export function calcFillPrice(
  side: 'BUY' | 'SELL',
  openPrice: number,
): number {
  const slip = openPrice * SLIPPAGE_FACTOR;
  return side === 'BUY' ? openPrice + slip : openPrice - slip;
}

export function calcFee(quantity: number, fillPrice: number): number {
  return quantity * fillPrice * PAPER_FEE_RATE;
}

export class PaperState {
  constructor(
    private readonly redis: Redis,
    private readonly userId: string,
  ) {}

  async getBalance(): Promise<PaperBalance> {
    const raw = await this.redis.get(REDIS_KEYS.paperBalance(this.userId));
    if (!raw) {
      await this.setBalance(DEFAULT_PAPER_BALANCE);
      return { ...DEFAULT_PAPER_BALANCE };
    }
    return JSON.parse(raw) as PaperBalance;
  }

  async setBalance(balance: PaperBalance): Promise<void> {
    await this.redis.set(REDIS_KEYS.paperBalance(this.userId), JSON.stringify(balance));
  }

  async getOpenOrders(): Promise<PaperOrder[]> {
    const raw = await this.redis.get(REDIS_KEYS.paperOrders(this.userId));
    if (!raw) return [];
    return (JSON.parse(raw) as PaperOrder[]).filter((o) => o.status === 'NEW');
  }

  async saveOrder(order: PaperOrder): Promise<void> {
    const existing = await this.getAllOrders();
    const idx = existing.findIndex((o) => o.clientOrderId === order.clientOrderId);
    if (idx >= 0) {
      existing[idx] = order;
    } else {
      existing.push(order);
    }
    // Keep only last 500 orders to bound memory
    const trimmed = existing.slice(-500);
    await this.redis.set(REDIS_KEYS.paperOrders(this.userId), JSON.stringify(trimmed));
  }

  async getAllOrders(): Promise<PaperOrder[]> {
    const raw = await this.redis.get(REDIS_KEYS.paperOrders(this.userId));
    if (!raw) return [];
    return JSON.parse(raw) as PaperOrder[];
  }

  async getOrder(clientOrderId: string): Promise<PaperOrder | null> {
    const all = await this.getAllOrders();
    return all.find((o) => o.clientOrderId === clientOrderId) ?? null;
  }
}
