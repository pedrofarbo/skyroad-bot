import { Module } from '@nestjs/common';
import { MarketDataService } from './market-data.service';
import { MarketDataController } from './market-data.controller';
import { redisProvider } from './redis.provider';
import { CandlesModule } from '../candles/candles.module';
import { EncryptionModule } from '../../common/crypto/encryption.module';

@Module({
  imports: [CandlesModule, EncryptionModule],
  providers: [MarketDataService, redisProvider],
  controllers: [MarketDataController],
  exports: [MarketDataService, redisProvider],
})
export class MarketDataModule {}
