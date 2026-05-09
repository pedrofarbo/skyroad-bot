/**
 * Market Data Worker — standalone entry point.
 *
 * In development the MarketDataModule is loaded directly inside the main API.
 * In production this file runs as a separate Heroku/Railway worker dyno:
 *   node dist/workers/market-data.worker.js
 *
 * The worker shares the same NestJS application but only bootstraps the
 * modules required for market data ingestion (no HTTP server).
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { User, ExchangeConnection, AuditLog, Candle } from '@skyroad/db';
import { MarketDataModule } from '../modules/market-data/market-data.module';
import appConfig from '../config/app.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    LoggerModule.forRoot({ pinoHttp: { level: 'info' } }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres' as const,
        url: process.env['DATABASE_URL'] ?? '',
        ssl: process.env['DATABASE_SSL'] === 'true' ? { rejectUnauthorized: false } : false,
        entities: [User, ExchangeConnection, AuditLog, Candle],
        synchronize: false,
        logging: ['error'],
      }),
    }),
    MarketDataModule,
  ],
})
class MarketDataWorkerModule {}

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(MarketDataWorkerModule, {
    bufferLogs: true,
  });
  app.enableShutdownHooks();

  const logger = app.get('PinoLogger');
  process.on('SIGTERM', async () => {
    logger?.log('Market data worker shutting down');
    await app.close();
    process.exit(0);
  });
}

void bootstrap();
