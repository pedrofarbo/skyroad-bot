import { Module } from '@nestjs/common';
import { StrategyEngineService } from './strategy-engine.service';
import { StrategiesModule } from '../strategies/strategies.module';
import { SignalsModule } from '../signals/signals.module';
import { MarketDataModule } from '../market-data/market-data.module';
import { RiskModule } from '../risk/risk.module';

@Module({
  imports: [MarketDataModule, StrategiesModule, SignalsModule, RiskModule],
  providers: [StrategyEngineService],
  exports: [StrategyEngineService],
})
export class StrategyEngineModule {}
