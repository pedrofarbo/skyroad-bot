import { Entity, Column, Index, PrimaryColumn } from 'typeorm';
import type { Timeframe } from '@skyroad/core';

@Entity('candles')
@Index(['symbol', 'timeframe', 'openTime'])
export class Candle {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  symbol!: string;

  @PrimaryColumn({ type: 'varchar', length: 10 })
  timeframe!: Timeframe;

  @PrimaryColumn({ name: 'open_time', type: 'timestamptz' })
  openTime!: Date;

  @Column({ type: 'numeric', precision: 20, scale: 8 })
  open!: number;

  @Column({ type: 'numeric', precision: 20, scale: 8 })
  high!: number;

  @Column({ type: 'numeric', precision: 20, scale: 8 })
  low!: number;

  @Column({ type: 'numeric', precision: 20, scale: 8 })
  close!: number;

  @Column({ type: 'numeric', precision: 28, scale: 8 })
  volume!: number;

  @Column({ name: 'close_time', type: 'timestamptz', nullable: true })
  closeTime?: Date;
}
