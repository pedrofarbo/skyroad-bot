import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BinanceAdapter } from '@skyroad/exchanges';
import { SUPPORTED_SYMBOLS, SUPPORTED_TIMEFRAMES } from '@skyroad/core';
import type { Candle, SupportedSymbol, Timeframe } from '@skyroad/core';
import { CandlesService } from '../candles/candles.service';
import { EncryptionService } from '../../common/crypto/encryption.service';

const SUBSCRIBED_TIMEFRAMES: Timeframe[] = ['1m', '15m', '1h', '4h'];

@Injectable()
export class MarketDataService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MarketDataService.name);
  private adapter: BinanceAdapter | null = null;
  private wsDisconnectedAt: Date | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly candlesService: CandlesService,
    private readonly encryptionService: EncryptionService,
  ) {}

  async onModuleInit(): Promise<void> {
    const apiKeyEnc = this.config.get<string>('BINANCE_TESTNET_API_KEY');
    const apiSecretEnc = this.config.get<string>('BINANCE_TESTNET_API_SECRET');

    if (!apiKeyEnc || !apiSecretEnc) {
      this.logger.warn(
        'BINANCE_TESTNET_API_KEY/SECRET not set — market data disabled. Set them to start receiving candles.',
      );
      return;
    }

    // Keys may be plain text in dev or encrypted in production
    const apiKey = this.tryDecrypt(apiKeyEnc);
    const apiSecret = this.tryDecrypt(apiSecretEnc);

    this.adapter = new BinanceAdapter({ apiKey, apiSecret, testnet: true });

    try {
      await this.adapter.connect();
      this.logger.log('Binance Testnet connected');
    } catch (err) {
      this.logger.error({ err }, 'Failed to connect to Binance Testnet');
      return;
    }

    await this.adapter.subscribeKlines(
      [...SUPPORTED_SYMBOLS] as SupportedSymbol[],
      SUBSCRIBED_TIMEFRAMES,
      (candle) => this.handleCandle(candle),
    );

    this.logger.log(
      `Subscribed to ${SUPPORTED_SYMBOLS.length} symbols × ${SUBSCRIBED_TIMEFRAMES.length} timeframes`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.adapter?.disconnect();
  }

  private async handleCandle(candle: Candle): Promise<void> {
    try {
      await this.candlesService.upsertCandle(candle);
    } catch (err) {
      this.logger.error({ err, symbol: candle.symbol }, 'Failed to persist candle');
    }
  }

  getStatus() {
    if (!this.adapter) {
      return { connected: false, exchange: 'binance_testnet', subscribedStreams: [], isPaper: false };
    }
    return this.adapter.getStatus();
  }

  isWsDown(): boolean {
    const status = this.getStatus();
    if (!status.connected) {
      this.wsDisconnectedAt ??= new Date();
      return true;
    }
    this.wsDisconnectedAt = null;
    return false;
  }

  wsDownSinceMs(): number | null {
    if (!this.wsDisconnectedAt) return null;
    return Date.now() - this.wsDisconnectedAt.getTime();
  }

  private tryDecrypt(value: string): string {
    try {
      return this.encryptionService.decrypt(value);
    } catch {
      // plain text (dev mode)
      return value;
    }
  }
}
