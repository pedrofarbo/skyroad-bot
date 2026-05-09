import { z } from 'zod';

export const RiskConfigSchema = z.object({
  riskPerTradePct: z.number().min(0.1).max(5).default(1.0),
  maxPositionSizePct: z.number().min(1).max(50).default(10),
  maxTradesPerDay: z.number().int().min(1).max(20).default(6),
  maxDailyLossPct: z.number().min(0.5).max(10).default(3.0),
  maxWeeklyLossPct: z.number().min(1).max(20).default(7.0),
  maxAlltimeDdPct: z.number().min(5).max(50).default(15.0),
  cooldownAfterLossMinutes: z.number().int().min(0).max(480).default(30),
  cooldownAfterWinMinutes: z.number().int().min(0).max(60).default(5),
  maxConsecutiveLosses: z.number().int().min(1).max(10).default(3),
  leverage: z.literal(1).default(1),
});

export type RiskConfig = z.infer<typeof RiskConfigSchema>;
