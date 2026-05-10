import { Module } from '@nestjs/common';
import { PaperTradingService } from './paper-trading.service';
import { OrdersModule } from '../orders/orders.module';
import { TradesModule } from '../trades/trades.module';
import { PositionsModule } from '../positions/positions.module';
import { RiskModule } from '../risk/risk.module';
import { SignalsModule } from '../signals/signals.module';

@Module({
  imports: [OrdersModule, TradesModule, PositionsModule, RiskModule, SignalsModule],
  providers: [PaperTradingService],
  exports: [PaperTradingService],
})
export class PaperTradingModule {}
