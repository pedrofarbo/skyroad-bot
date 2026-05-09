import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TradingGateway } from './trading.gateway';
import { MarketDataModule } from '../modules/market-data/market-data.module';

@Module({
  imports: [
    MarketDataModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('app.jwtSecret'),
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [TradingGateway],
  exports: [TradingGateway],
})
export class WsModule {}
