import type { RiskConfig } from '@skyroad/core';
import type { IRiskStateStore } from './risk-state.interface';

export interface RiskSignal {
  userId: string;
  strategyId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  signalPrice: number;
  stopLoss: number;
  takeProfit: number;
}

export interface RiskDecision {
  approved: boolean;
  reason?: string;
  positionSizeUsdt?: number;
}

export type RiskConfigWithEquity = RiskConfig & { equity: number };

function reject(reason: string): RiskDecision {
  return { approved: false, reason };
}

export class RiskEngine {
  constructor(
    private readonly state: IRiskStateStore,
    private readonly setHalted: (reason: string) => Promise<void>,
    private readonly isHalted: (userId: string) => Promise<boolean>,
  ) {}

  async validateSignal(
    signal: RiskSignal,
    config: RiskConfigWithEquity,
  ): Promise<RiskDecision> {
    // Layer 1 — Kill switch
    if (await this.isHalted(signal.userId)) {
      return reject('system_halt');
    }

    // Layer 2 — Stop loss mandatory and valid
    if (!signal.stopLoss || signal.stopLoss <= 0) {
      return reject('missing_stop_loss');
    }
    if (signal.side === 'BUY' && signal.stopLoss >= signal.signalPrice) {
      return reject('invalid_stop_loss');
    }
    if (signal.side === 'SELL' && signal.stopLoss <= signal.signalPrice) {
      return reject('invalid_stop_loss');
    }

    // Layer 3 — Daily drawdown limit
    const dailyPnl = await this.state.getDailyPnl(signal.userId);
    const dailyLimit = -(config.equity * config.maxDailyLossPct) / 100;
    if (dailyPnl <= dailyLimit) {
      return reject('daily_drawdown_limit');
    }

    // Layer 4 — Weekly drawdown limit (circuit breaker)
    const weeklyPnl = await this.state.getWeeklyPnl(signal.userId);
    const weeklyLimit = -(config.equity * config.maxWeeklyLossPct) / 100;
    if (weeklyPnl <= weeklyLimit) {
      await this.setHalted('weekly_drawdown_circuit_breaker');
      return reject('weekly_drawdown_limit');
    }

    // Layer 5 — All-time drawdown limit (circuit breaker)
    const totalPnl = await this.state.getTotalPnl(signal.userId);
    const totalLimit = -(config.equity * config.maxAlltimeDdPct) / 100;
    if (totalPnl <= totalLimit) {
      await this.setHalted('alltime_drawdown_circuit_breaker');
      return reject('alltime_drawdown_limit');
    }

    // Layer 6 — Max trades per day
    const tradesToday = await this.state.getTradesToday(signal.userId);
    if (tradesToday >= config.maxTradesPerDay) {
      return reject('max_trades_per_day');
    }

    // Layer 7 — Loss cooldown
    const lastLossMs = await this.state.getLastLossMs(signal.userId);
    if (lastLossMs > 0) {
      const elapsedMs = Date.now() - lastLossMs;
      const cooldownMs = config.cooldownAfterLossMinutes * 60_000;
      if (elapsedMs < cooldownMs) {
        return reject('loss_cooldown');
      }
    }

    // Layer 8 — Win cooldown
    const lastWinMs = await this.state.getLastWinMs(signal.userId);
    if (lastWinMs > 0) {
      const elapsedMs = Date.now() - lastWinMs;
      const cooldownMs = config.cooldownAfterWinMinutes * 60_000;
      if (elapsedMs < cooldownMs) {
        return reject('win_cooldown');
      }
    }

    // Layer 9 — Consecutive losses
    const consecLosses = await this.state.getConsecLosses(signal.userId);
    if (consecLosses >= config.maxConsecutiveLosses) {
      return reject('max_consecutive_losses');
    }

    // Layer 10 — Position sizing
    const stopDistance =
      Math.abs(signal.signalPrice - signal.stopLoss) / signal.signalPrice;
    if (stopDistance <= 0) {
      return reject('zero_stop_distance');
    }
    const riskAmount = (config.equity * config.riskPerTradePct) / 100;
    const sizeFromRisk = riskAmount / stopDistance;
    const maxSize = (config.equity * config.maxPositionSizePct) / 100;
    const positionSizeUsdt = Math.min(sizeFromRisk, maxSize);

    // Layer 11 — Leverage (always 1 — enforced by config schema)
    // config.leverage === 1 is guaranteed by RiskConfigSchema z.literal(1)

    return { approved: true, positionSizeUsdt };
  }

  async recordTrade(
    userId: string,
    pnl: number,
    config: RiskConfigWithEquity,
  ): Promise<void> {
    await this.state.addPnl(userId, pnl);
    await this.state.incrementTradesToday(userId);

    if (pnl < 0) {
      await this.state.setLastLossMs(userId, Date.now());
      const current = await this.state.getConsecLosses(userId);
      await this.state.setConsecLosses(userId, current + 1);

      // Circuit breaker: weekly drawdown
      const weeklyPnl = await this.state.getWeeklyPnl(userId);
      const weeklyLimit = -(config.equity * config.maxWeeklyLossPct) / 100;
      if (weeklyPnl <= weeklyLimit) {
        await this.setHalted('weekly_drawdown_circuit_breaker');
      }

      // Circuit breaker: all-time drawdown
      const totalPnl = await this.state.getTotalPnl(userId);
      const totalLimit = -(config.equity * config.maxAlltimeDdPct) / 100;
      if (totalPnl <= totalLimit) {
        await this.setHalted('alltime_drawdown_circuit_breaker');
      }
    } else {
      await this.state.setLastWinMs(userId, Date.now());
      await this.state.setConsecLosses(userId, 0);
    }
  }
}
