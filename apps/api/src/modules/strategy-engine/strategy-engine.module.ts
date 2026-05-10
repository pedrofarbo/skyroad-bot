import { Module } from '@nestjs/common';
import { StrategyEngineService } from './strategy-engine.service';
import { StrategiesModule } from '../strategies/strategies.module';
import { SignalsModule } from '../signals/signals.module';
import { RiskModule } from '../risk/risk.module';
import { WsModule } from '../../ws/ws.module';
import { OrdersModule } from '../orders/orders.module';
import { PositionsModule } from '../positions/positions.module';

@Module({
  imports: [StrategiesModule, SignalsModule, RiskModule, WsModule, OrdersModule, PositionsModule],
  providers: [StrategyEngineService],
  exports: [StrategyEngineService],
})
export class StrategyEngineModule {}
