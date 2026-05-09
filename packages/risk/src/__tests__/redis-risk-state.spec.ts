import { RedisRiskState, IRedisClient } from '../redis-risk-state';

type PipelineCommands = Array<{ cmd: string; key: string; args: unknown[] }>;

function makeRedis(store: Map<string, string>): IRedisClient & { _pipelineRecorded: PipelineCommands } {
  const recorded: PipelineCommands = [];

  return {
    _pipelineRecorded: recorded,

    async get(key: string) {
      return store.get(key) ?? null;
    },
    async set(key: string, value: string, ...rest: unknown[]) {
      store.set(key, value);
      return 'OK';
    },
    async incrbyfloat(key: string, delta: number) {
      const prev = parseFloat(store.get(key) ?? '0');
      const next = prev + delta;
      store.set(key, String(next));
      return String(next);
    },
    async incr(key: string) {
      const prev = parseInt(store.get(key) ?? '0', 10);
      const next = prev + 1;
      store.set(key, String(next));
      return next;
    },
    async expireat(key: string, ts: number) {
      return 1;
    },
    async exists(key: string) {
      return store.has(key) ? 1 : 0;
    },
    pipeline() {
      const ops: PipelineCommands = [];
      const pl = {
        incrbyfloat(key: string, delta: number) {
          ops.push({ cmd: 'incrbyfloat', key, args: [delta] });
          return pl;
        },
        incr(key: string) {
          ops.push({ cmd: 'incr', key, args: [] });
          return pl;
        },
        expireat(key: string, ts: number) {
          ops.push({ cmd: 'expireat', key, args: [ts] });
          return pl;
        },
        async exec() {
          for (const op of ops) {
            if (op.cmd === 'incrbyfloat') {
              const prev = parseFloat(store.get(op.key) ?? '0');
              store.set(op.key, String(prev + (op.args[0] as number)));
            } else if (op.cmd === 'incr') {
              const prev = parseInt(store.get(op.key) ?? '0', 10);
              store.set(op.key, String(prev + 1));
            }
            recorded.push(op);
          }
          return [];
        },
      };
      return pl;
    },
  };
}

describe('RedisRiskState', () => {
  let store: Map<string, string>;
  let redis: ReturnType<typeof makeRedis>;
  let state: RedisRiskState;

  beforeEach(() => {
    store = new Map();
    redis = makeRedis(store);
    state = new RedisRiskState(redis);
  });

  describe('getters — return 0 when key absent', () => {
    it('getDailyPnl returns 0 when missing', async () => {
      expect(await state.getDailyPnl('u1')).toBe(0);
    });
    it('getWeeklyPnl returns 0 when missing', async () => {
      expect(await state.getWeeklyPnl('u1')).toBe(0);
    });
    it('getTotalPnl returns 0 when missing', async () => {
      expect(await state.getTotalPnl('u1')).toBe(0);
    });
    it('getTradesToday returns 0 when missing', async () => {
      expect(await state.getTradesToday('u1')).toBe(0);
    });
    it('getConsecLosses returns 0 when missing', async () => {
      expect(await state.getConsecLosses('u1')).toBe(0);
    });
    it('getLastLossMs returns 0 when missing', async () => {
      expect(await state.getLastLossMs('u1')).toBe(0);
    });
    it('getLastWinMs returns 0 when missing', async () => {
      expect(await state.getLastWinMs('u1')).toBe(0);
    });
  });

  describe('addPnl', () => {
    it('increments daily, weekly, and total PnL atomically', async () => {
      await state.addPnl('u1', 50);
      expect(await state.getDailyPnl('u1')).toBe(50);
      expect(await state.getWeeklyPnl('u1')).toBe(50);
      expect(await state.getTotalPnl('u1')).toBe(50);
    });

    it('accumulates on multiple calls', async () => {
      await state.addPnl('u1', 30);
      await state.addPnl('u1', -10);
      expect(await state.getTotalPnl('u1')).toBeCloseTo(20);
    });

    it('sets expireat on first call for daily key', async () => {
      await state.addPnl('u1', 10);
      const expireOps = redis._pipelineRecorded.filter(
        (op) => op.cmd === 'expireat' && (op.key as string).includes('daily_pnl'),
      );
      expect(expireOps).toHaveLength(1);
    });

    it('sets expireat on first call for weekly key', async () => {
      await state.addPnl('u1', 10);
      const expireOps = redis._pipelineRecorded.filter(
        (op) => op.cmd === 'expireat' && (op.key as string).includes('weekly_pnl'),
      );
      expect(expireOps).toHaveLength(1);
    });

    it('does NOT set expireat on subsequent calls when key already exists', async () => {
      await state.addPnl('u1', 10);
      const before = redis._pipelineRecorded.length;
      await state.addPnl('u1', 5);
      const after = redis._pipelineRecorded.length;
      // second call should have 3 incrbyfloat ops but no new expireat
      const newExpireOps = redis._pipelineRecorded
        .slice(before)
        .filter((op) => op.cmd === 'expireat');
      expect(newExpireOps).toHaveLength(0);
      expect(after - before).toBe(3); // only 3 incrbyfloat
    });
  });

  describe('incrementTradesToday', () => {
    it('increments from 0', async () => {
      await state.incrementTradesToday('u1');
      expect(await state.getTradesToday('u1')).toBe(1);
    });

    it('increments multiple times', async () => {
      await state.incrementTradesToday('u1');
      await state.incrementTradesToday('u1');
      await state.incrementTradesToday('u1');
      expect(await state.getTradesToday('u1')).toBe(3);
    });
  });

  describe('setConsecLosses', () => {
    it('stores and retrieves the count', async () => {
      await state.setConsecLosses('u1', 3);
      expect(await state.getConsecLosses('u1')).toBe(3);
    });

    it('can reset to 0', async () => {
      await state.setConsecLosses('u1', 5);
      await state.setConsecLosses('u1', 0);
      expect(await state.getConsecLosses('u1')).toBe(0);
    });
  });

  describe('setLastLossMs', () => {
    it('stores and retrieves the timestamp', async () => {
      const ts = Date.now();
      await state.setLastLossMs('u1', ts);
      expect(await state.getLastLossMs('u1')).toBe(ts);
    });
  });

  describe('setLastWinMs', () => {
    it('stores and retrieves the timestamp', async () => {
      const ts = Date.now();
      await state.setLastWinMs('u1', ts);
      expect(await state.getLastWinMs('u1')).toBe(ts);
    });
  });
});
