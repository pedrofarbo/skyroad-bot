import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { MarketDataService } from './market-data.service';

@Controller('exchange/status')
@UseGuards(AuthGuard('jwt'))
export class MarketDataController {
  constructor(private readonly marketDataService: MarketDataService) {}

  @Get()
  status() {
    return this.marketDataService.getStatus();
  }
}
