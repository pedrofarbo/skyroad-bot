import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Candle } from '@skyroad/db';
import { CandlesService } from './candles.service';
import { CandlesController } from './candles.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Candle])],
  providers: [CandlesService],
  controllers: [CandlesController],
  exports: [CandlesService],
})
export class CandlesModule {}
