import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExchangeConnection } from '@skyroad/db';
import { ExchangesService } from './exchanges.service';
import { ExchangesController } from './exchanges.controller';
import { EncryptionModule } from '../../common/crypto/encryption.module';

@Module({
  imports: [TypeOrmModule.forFeature([ExchangeConnection]), EncryptionModule],
  providers: [ExchangesService],
  controllers: [ExchangesController],
  exports: [ExchangesService],
})
export class ExchangesModule {}
