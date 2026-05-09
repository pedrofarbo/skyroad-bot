import { RiskEngine } from '../risk-engine';
import type { RiskSignal, RiskConfigWithEquity } from '../risk-engine';
import type { IRiskStateStore } from '../risk-state.interface';

class MockState implements IRiskStateStore {
  dailyPnl = 0;
  weeklyPnl = 0;
  totalPnl = 0;
  tradesToday = 0;
  consecLosses = 0;
  lastLossMs = 0;
  lastWinMs = 0;

  async getDailyPnl(): Promise<number> { return this.dailyPnl; }
  async getWeeklyPnl(): Promise<number> { return this.weeklyPnl; }
  async getTotalPnl(): Promise<number> { return this.totalPnl; }
  async getTradesToday(): Promise<number> { return this.tradesToday; }
  async getConsecLosses(): Promise<number> { return this.consecLosses; }
  async getLastLossMs(): Promise<number> { return this.lastLossMs; }
  async getLastWinMs(): Promise<number> { return this.lastWinMs; }
  async addPnl(_: string, delta: number): Promise<void> {
    this.dailyPnl += delta;
    this.weeklyPnl += delta;
    this.totalPnl += delta;
  }
  async incrementTradesToday(): Promise<void> { this.tradesToday++; }
  async setConsecLosses(_: string, n: number): Promise<void> { this.consecLosses = n; }
  async setLastLossMs(_: string, ts: number): Promise<void> { this.lastLossMs = ts; }
  async setLastWinMs(_: string, ts: number): Promise<void> { this.lastWinMs = ts; }
}

const BASE_SIGNAL: RiskSignal = {
  userId: 'user-1',
  strategyId: 'strat-1',
  symbol: 'BTCUSDT',
  side: 'BUY',
  signalPrice: 50_000,
  stopLoss: 49_000,   // 2% below
  takeProfit: 52_000,
};

const BASE_CONFIG: RiskConfigWithEquity = {
  equity: 10_000,
  riskPerTradePct: 1,
  maxPositionSizePct: 10,
  maxTradesPerDay: 6,
  maxDailyLossPct: 3,
  maxWeeklyLossPct: 7,
  maxAlltimeDdPct: 15,
  cooldownAfterLossMinutes: 30,
  cooldownAfterWinMinutes: 5,
  maxConsecutiveLosses: 3,
  leverage: 1,
};

function makeEngine(state: MockState, halted = false) {
  const haltedFlag = { value: halted };
  const setHalted = jest.fn(async () => { haltedFlag.value = true; });
  const isHalted = jest.fn(async () => haltedFlag.value);
  const engine = new RiskEngine(state, setHalted, isHalted);
  return { engine, setHalted, isHalted, haltedFlag };
}

// ─── Layer 1: Kill switch ──────────────────────────────────────────────────

describe('Layer 1 — Kill switch', () => {
  it('rejects when system is halted', async () => {
    const { engine } = makeEngine(new MockState(), true);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('system_halt');
  });

  it('passes when system is not halted', async () => {
    const { engine } = makeEngine(new MockState(), false);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 2: Stop loss ────────────────────────────────────────────────────

describe('Layer 2 — Stop loss', () => {
  it('rejects signal with stopLoss = 0', async () => {
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(
      { ...BASE_SIGNAL, stopLoss: 0 },
      BASE_CONFIG,
    );
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('missing_stop_loss');
  });

  it('rejects BUY signal where stopLoss >= signalPrice', async () => {
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(
      { ...BASE_SIGNAL, side: 'BUY', signalPrice: 50_000, stopLoss: 50_001 },
      BASE_CONFIG,
    );
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('invalid_stop_loss');
  });

  it('rejects SELL signal where stopLoss <= signalPrice', async () => {
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(
      { ...BASE_SIGNAL, side: 'SELL', signalPrice: 50_000, stopLoss: 49_999 },
      BASE_CONFIG,
    );
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('invalid_stop_loss');
  });

  it('accepts valid SELL with stopLoss above price', async () => {
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(
      { ...BASE_SIGNAL, side: 'SELL', signalPrice: 50_000, stopLoss: 51_000 },
      BASE_CONFIG,
    );
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 3: Daily drawdown ───────────────────────────────────────────────

describe('Layer 3 — Daily drawdown', () => {
  it('rejects when daily PnL equals the limit', async () => {
    const state = new MockState();
    state.dailyPnl = -300; // -3% of 10k equity
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('daily_drawdown_limit');
  });

  it('rejects when daily PnL exceeds the limit', async () => {
    const state = new MockState();
    state.dailyPnl = -400;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('daily_drawdown_limit');
  });

  it('passes when daily PnL is within limit', async () => {
    const state = new MockState();
    state.dailyPnl = -299;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 4: Weekly drawdown ──────────────────────────────────────────────

describe('Layer 4 — Weekly drawdown (circuit breaker)', () => {
  it('rejects and triggers halt when weekly limit is reached', async () => {
    const state = new MockState();
    state.weeklyPnl = -700; // -7% of 10k
    const { engine, setHalted } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('weekly_drawdown_limit');
    expect(setHalted).toHaveBeenCalledWith('weekly_drawdown_circuit_breaker');
  });

  it('passes when weekly PnL is within limit', async () => {
    const state = new MockState();
    state.weeklyPnl = -699;
    const { engine, setHalted } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
    expect(setHalted).not.toHaveBeenCalled();
  });
});

// ─── Layer 5: All-time drawdown ────────────────────────────────────────────

describe('Layer 5 — All-time drawdown (circuit breaker)', () => {
  it('rejects and triggers halt when all-time limit is reached', async () => {
    const state = new MockState();
    state.totalPnl = -1500; // -15% of 10k
    const { engine, setHalted } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('alltime_drawdown_limit');
    expect(setHalted).toHaveBeenCalledWith('alltime_drawdown_circuit_breaker');
  });
});

// ─── Layer 6: Max trades per day ──────────────────────────────────────────

describe('Layer 6 — Max trades per day', () => {
  it('rejects when daily trade count is reached', async () => {
    const state = new MockState();
    state.tradesToday = 6;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('max_trades_per_day');
  });

  it('passes when below the daily trade limit', async () => {
    const state = new MockState();
    state.tradesToday = 5;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 7: Loss cooldown ────────────────────────────────────────────────

describe('Layer 7 — Loss cooldown', () => {
  it('rejects when within loss cooldown window', async () => {
    const state = new MockState();
    state.lastLossMs = Date.now() - 5 * 60_000; // 5 min ago, cooldown is 30min
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('loss_cooldown');
  });

  it('passes when loss cooldown has expired', async () => {
    const state = new MockState();
    state.lastLossMs = Date.now() - 31 * 60_000; // 31 min ago
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });

  it('passes when there has been no previous loss', async () => {
    const state = new MockState();
    state.lastLossMs = 0;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 8: Win cooldown ─────────────────────────────────────────────────

describe('Layer 8 — Win cooldown', () => {
  it('rejects when within win cooldown window', async () => {
    const state = new MockState();
    state.lastWinMs = Date.now() - 2 * 60_000; // 2 min ago, cooldown is 5min
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('win_cooldown');
  });

  it('passes when win cooldown has expired', async () => {
    const state = new MockState();
    state.lastWinMs = Date.now() - 6 * 60_000; // 6 min ago
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 9: Consecutive losses ──────────────────────────────────────────

describe('Layer 9 — Consecutive losses', () => {
  it('rejects when consecutive losses reach the limit', async () => {
    const state = new MockState();
    state.consecLosses = 3;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(false);
    expect(result.reason).toBe('max_consecutive_losses');
  });

  it('passes with 2 consecutive losses (below limit of 3)', async () => {
    const state = new MockState();
    state.consecLosses = 2;
    const { engine } = makeEngine(state);
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
  });
});

// ─── Layer 10: Position sizing ─────────────────────────────────────────────

describe('Layer 10 — Position sizing', () => {
  it('computes correct position size from risk %', async () => {
    // stop_distance = |50000 - 49000| / 50000 = 2%
    // risk_amount = 10000 * 1% = 100 USDT
    // size_from_risk = 100 / 0.02 = 5000 USDT
    // max_size = 10000 * 10% = 1000 USDT
    // final = min(5000, 1000) = 1000 USDT (capped by max_position_pct)
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result.approved).toBe(true);
    expect(result.positionSizeUsdt).toBe(1000);
  });

  it('uses risk-based size when smaller than max position', async () => {
    // Tight stop: stop_distance = 1000/50000 = 2%, risk_amount = 50 (0.5%)
    // size_from_risk = 50 / 0.02 = 2500, max = 20000 * 10% = 2000 → 2000
    // Actually let me use: equity=10k, risk=0.5%, stop 5%
    // risk = 50, stopDist = 0.05, size_from_risk = 1000, max = 1000 → equal
    const config: RiskConfigWithEquity = {
      ...BASE_CONFIG,
      riskPerTradePct: 1,
      maxPositionSizePct: 100, // no cap
      equity: 10_000,
    };
    const signal: RiskSignal = {
      ...BASE_SIGNAL,
      signalPrice: 50_000,
      stopLoss: 48_000, // 4% below
    };
    // risk_amount = 10000 * 1% = 100
    // stopDist = 2000/50000 = 4%
    // size = 100 / 0.04 = 2500
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(signal, config);
    expect(result.approved).toBe(true);
    expect(result.positionSizeUsdt).toBeCloseTo(2500, 0);
  });
});

// ─── recordTrade ───────────────────────────────────────────────────────────

describe('recordTrade', () => {
  it('updates state on a loss', async () => {
    const state = new MockState();
    const { engine } = makeEngine(state);
    await engine.recordTrade('user-1', -150, BASE_CONFIG);
    expect(state.dailyPnl).toBe(-150);
    expect(state.weeklyPnl).toBe(-150);
    expect(state.totalPnl).toBe(-150);
    expect(state.tradesToday).toBe(1);
    expect(state.consecLosses).toBe(1);
    expect(state.lastLossMs).toBeGreaterThan(0);
    expect(state.lastWinMs).toBe(0);
  });

  it('resets consecutive losses on a win', async () => {
    const state = new MockState();
    state.consecLosses = 2;
    const { engine } = makeEngine(state);
    await engine.recordTrade('user-1', 200, BASE_CONFIG);
    expect(state.consecLosses).toBe(0);
    expect(state.lastWinMs).toBeGreaterThan(0);
    expect(state.lastLossMs).toBe(0);
  });

  it('increments consecutive losses after repeated losses', async () => {
    const state = new MockState();
    const { engine } = makeEngine(state);
    await engine.recordTrade('user-1', -100, BASE_CONFIG);
    await engine.recordTrade('user-1', -100, BASE_CONFIG);
    expect(state.consecLosses).toBe(2);
  });

  it('triggers halt when weekly drawdown limit is breached after a loss', async () => {
    const state = new MockState();
    state.weeklyPnl = -650;
    const { engine, setHalted } = makeEngine(state);
    await engine.recordTrade('user-1', -60, BASE_CONFIG); // total weekly = -710 > -700
    expect(setHalted).toHaveBeenCalledWith('weekly_drawdown_circuit_breaker');
  });

  it('triggers halt when all-time drawdown limit is breached after a loss', async () => {
    const state = new MockState();
    state.totalPnl = -1400;
    const { engine, setHalted } = makeEngine(state);
    await engine.recordTrade('user-1', -110, BASE_CONFIG); // total = -1510 > -1500
    expect(setHalted).toHaveBeenCalledWith('alltime_drawdown_circuit_breaker');
  });

  it('does NOT trigger halt when a win brings drawdown back in range', async () => {
    const state = new MockState();
    state.weeklyPnl = -600;
    const { engine, setHalted } = makeEngine(state);
    await engine.recordTrade('user-1', 100, BASE_CONFIG);
    expect(setHalted).not.toHaveBeenCalled();
  });
});

// ─── Full happy-path ───────────────────────────────────────────────────────

describe('Happy path', () => {
  it('approves a valid signal and returns a position size', async () => {
    const { engine } = makeEngine(new MockState());
    const result = await engine.validateSignal(BASE_SIGNAL, BASE_CONFIG);
    expect(result).toMatchObject({
      approved: true,
      positionSizeUsdt: expect.any(Number),
    });
    expect(result.positionSizeUsdt).toBeGreaterThan(0);
  });
});
