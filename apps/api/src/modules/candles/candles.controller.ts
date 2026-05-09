import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { z } from 'zod';
import type { SupportedSymbol, Timeframe } from '@skyroad/core';
import { SUPPORTED_SYMBOLS, SUPPORTED_TIMEFRAMES } from '@skyroad/core';
import { CandlesService } from './candles.service';

const QuerySchema = z.object({
  symbol: z.enum(SUPPORTED_SYMBOLS),
  timeframe: z.enum(SUPPORTED_TIMEFRAMES),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

@Controller('candles')
@UseGuards(AuthGuard('jwt'))
export class CandlesController {
  constructor(private readonly candlesService: CandlesService) {}

  @Get()
  async getCandles(@Query() query: unknown) {
    const { symbol, timeframe, limit } = QuerySchema.parse(query);
    return this.candlesService.getLatestCandles(
      symbol as SupportedSymbol,
      timeframe as Timeframe,
      limit,
    );
  }
}
