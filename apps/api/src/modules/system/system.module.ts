import { Module } from '@nestjs/common';
import { SystemController } from './system.controller';
import { SystemService } from './system.service';
import { redisProvider } from '../market-data/redis.provider';

@Module({
  controllers: [SystemController],
  providers: [SystemService, redisProvider],
  exports: [SystemService],
})
export class SystemModule {}
