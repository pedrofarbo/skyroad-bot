import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TradingGateway } from './trading.gateway';
import { PositionsModule } from '../modules/positions/positions.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('app.jwtSecret'),
      }),
      inject: [ConfigService],
    }),
    PositionsModule,
  ],
  providers: [TradingGateway],
  exports: [TradingGateway],
})
export class WsModule {}
