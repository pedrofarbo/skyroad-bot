import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { User, ExchangeConnection, AuditLog, Candle, Order, Trade, Position, Strategy, Signal } from '@skyroad/db';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SystemModule } from './modules/system/system.module';
import { MarketDataModule } from './modules/market-data/market-data.module';
import { CandlesModule } from './modules/candles/candles.module';
import { ExchangesModule } from './modules/exchanges/exchanges.module';
import { OrdersModule } from './modules/orders/orders.module';
import { TradesModule } from './modules/trades/trades.module';
import { PositionsModule } from './modules/positions/positions.module';
import { PaperTradingModule } from './modules/paper-trading/paper-trading.module';
import { StrategiesModule } from './modules/strategies/strategies.module';
import { SignalsModule } from './modules/signals/signals.module';
import { StrategyEngineModule } from './modules/strategy-engine/strategy-engine.module';
import { RiskModule } from './modules/risk/risk.module';
import { WsModule } from './ws/ws.module';
import appConfig from './config/app.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      envFilePath: ['.env.local', '.env'],
    }),

    LoggerModule.forRootAsync({
      useFactory: () => ({
        pinoHttp: {
          level: process.env['NODE_ENV'] === 'production' ? 'info' : 'debug',
          ...(process.env['NODE_ENV'] !== 'production' && {
            transport: {
              target: 'pino-pretty',
              options: { colorize: true, translateTime: 'SYS:standard' },
            },
          }),
          redact: {
            paths: ['req.headers.authorization', '*.apiKey', '*.apiSecret', '*.password'],
            censor: '[REDACTED]',
          },
        },
      }),
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('DATABASE_URL'),
        ssl: config.get('DATABASE_SSL') === 'true' ? { rejectUnauthorized: false } : false,
        entities: [User, ExchangeConnection, AuditLog, Candle, Order, Trade, Position, Strategy, Signal],
        migrations: [],
        synchronize: false,
        logging: config.get('NODE_ENV') === 'development' ? ['error'] : ['error'],
      }),
      inject: [ConfigService],
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),

    HealthModule,
    AuthModule,
    UsersModule,
    SystemModule,
    CandlesModule,
    ExchangesModule,
    MarketDataModule,
    OrdersModule,
    TradesModule,
    PositionsModule,
    PaperTradingModule,
    StrategiesModule,
    SignalsModule,
    StrategyEngineModule,
    RiskModule,
    WsModule,
  ],
})
export class AppModule {}
