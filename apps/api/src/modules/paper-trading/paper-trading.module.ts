import { Module } from '@nestjs/common';
import { PaperTradingService } from './paper-trading.service';
import { OrdersModule } from '../orders/orders.module';
import { TradesModule } from '../trades/trades.module';
import { PositionsModule } from '../positions/positions.module';
import { MarketDataModule } from '../market-data/market-data.module';
import { RiskModule } from '../risk/risk.module';

@Module({
  imports: [MarketDataModule, OrdersModule, TradesModule, PositionsModule, RiskModule],
  providers: [PaperTradingService],
  exports: [PaperTradingService],
})
export class PaperTradingModule {}
