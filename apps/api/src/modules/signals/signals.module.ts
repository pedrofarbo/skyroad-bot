import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Signal } from '@skyroad/db';
import { SignalsService } from './signals.service';

@Module({
  imports: [TypeOrmModule.forFeature([Signal])],
  providers: [SignalsService],
  exports: [SignalsService],
})
export class SignalsModule {}
