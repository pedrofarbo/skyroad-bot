import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Strategy } from '@skyroad/db';
import { StrategiesService } from './strategies.service';
import { StrategiesController } from './strategies.controller';
import { SignalsModule } from '../signals/signals.module';

@Module({
  imports: [TypeOrmModule.forFeature([Strategy]), SignalsModule],
  providers: [StrategiesService],
  controllers: [StrategiesController],
  exports: [StrategiesService],
})
export class StrategiesModule {}
