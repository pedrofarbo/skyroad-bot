import type { IRiskStateStore } from './risk-state.interface';

/** Minimal Redis interface needed (avoids importing ioredis in pure package) */
export interface IRedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
  set(key: string, value: string, exMode: 'EX', seconds: number): Promise<unknown>;
  incrbyfloat(key: string, delta: number): Promise<string>;
  incr(key: string): Promise<number>;
  expireat(key: string, timestamp: number): Promise<number>;
  exists(key: string): Promise<number>;
  pipeline(): {
    incrbyfloat(key: string, delta: number): unknown;
    incr(key: string): unknown;
    expireat(key: string, timestamp: number): unknown;
    exec(): Promise<unknown>;
  };
}

function secondsUntilMidnightUtc(): number {
  const now = new Date();
  const midnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return Math.max(1, Math.floor((midnight.getTime() - now.getTime()) / 1000));
}

function secondsUntilNextMondayUtc(): number {
  const now = new Date();
  const day = now.getUTCDay(); // 0=Sun
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  const nextMonday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMonday),
  );
  return Math.max(1, Math.floor((nextMonday.getTime() - now.getTime()) / 1000));
}

const KEYS = {
  dailyPnl: (u: string) => `risk:daily_pnl:${u}`,
  weeklyPnl: (u: string) => `risk:weekly_pnl:${u}`,
  totalPnl: (u: string) => `risk:total_pnl:${u}`,
  tradesToday: (u: string) => `risk:trades_today:${u}`,
  consecLosses: (u: string) => `risk:consec_losses:${u}`,
  lastLossMs: (u: string) => `risk:last_loss_ms:${u}`,
  lastWinMs: (u: string) => `risk:last_win_ms:${u}`,
};

export class RedisRiskState implements IRiskStateStore {
  constructor(private readonly redis: IRedisClient) {}

  async getDailyPnl(userId: string): Promise<number> {
    return parseFloat((await this.redis.get(KEYS.dailyPnl(userId))) ?? '0');
  }

  async getWeeklyPnl(userId: string): Promise<number> {
    return parseFloat((await this.redis.get(KEYS.weeklyPnl(userId))) ?? '0');
  }

  async getTotalPnl(userId: string): Promise<number> {
    return parseFloat((await this.redis.get(KEYS.totalPnl(userId))) ?? '0');
  }

  async getTradesToday(userId: string): Promise<number> {
    return parseInt((await this.redis.get(KEYS.tradesToday(userId))) ?? '0', 10);
  }

  async getConsecLosses(userId: string): Promise<number> {
    return parseInt((await this.redis.get(KEYS.consecLosses(userId))) ?? '0', 10);
  }

  async getLastLossMs(userId: string): Promise<number> {
    return parseInt((await this.redis.get(KEYS.lastLossMs(userId))) ?? '0', 10);
  }

  async getLastWinMs(userId: string): Promise<number> {
    return parseInt((await this.redis.get(KEYS.lastWinMs(userId))) ?? '0', 10);
  }

  async addPnl(userId: string, delta: number): Promise<void> {
    const dailyKey = KEYS.dailyPnl(userId);
    const weeklyKey = KEYS.weeklyPnl(userId);
    const totalKey = KEYS.totalPnl(userId);

    const [dailyExists, weeklyExists] = await Promise.all([
      this.redis.exists(dailyKey),
      this.redis.exists(weeklyKey),
    ]);

    const pl = this.redis.pipeline();
    pl.incrbyfloat(dailyKey, delta);
    pl.incrbyfloat(weeklyKey, delta);
    pl.incrbyfloat(totalKey, delta);
    if (!dailyExists) pl.expireat(dailyKey, epochAtMidnight());
    if (!weeklyExists) pl.expireat(weeklyKey, epochAtNextMonday());
    await pl.exec();
  }

  async incrementTradesToday(userId: string): Promise<void> {
    const key = KEYS.tradesToday(userId);
    const exists = await this.redis.exists(key);
    await this.redis.incr(key);
    if (!exists) await this.redis.expireat(key, epochAtMidnight());
  }

  async setConsecLosses(userId: string, count: number): Promise<void> {
    await this.redis.set(KEYS.consecLosses(userId), String(count));
  }

  async setLastLossMs(userId: string, ts: number): Promise<void> {
    await this.redis.set(KEYS.lastLossMs(userId), String(ts), 'EX', 86_400);
  }

  async setLastWinMs(userId: string, ts: number): Promise<void> {
    await this.redis.set(KEYS.lastWinMs(userId), String(ts), 'EX', 3_600);
  }
}

function epochAtMidnight(): number {
  return Math.floor(Date.now() / 1000) + secondsUntilMidnightUtc();
}

function epochAtNextMonday(): number {
  return Math.floor(Date.now() / 1000) + secondsUntilNextMondayUtc();
}
