import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export type DbTradeSide = 'LONG' | 'SHORT';
export type DbTradeStatus = 'OPEN' | 'CLOSED' | 'ERROR';
export type DbExitReason = 'TP' | 'SL' | 'MANUAL' | 'TRAILING' | 'TIMEOUT' | 'CIRCUIT_BREAKER';

@Entity('trades')
@Index(['userId', 'openedAt'])
@Index(['status'], { where: `status = 'OPEN'` })
export class Trade {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'strategy_id', type: 'uuid', nullable: true })
  strategyId?: string;

  @Column({ length: 20 })
  symbol!: string;

  @Column({ type: 'varchar', length: 10 })
  side!: DbTradeSide;

  @Column({ name: 'entry_order_id', type: 'uuid', nullable: true })
  entryOrderId?: string;

  @Column({ name: 'exit_order_id', type: 'uuid', nullable: true })
  exitOrderId?: string;

  @Column({ name: 'entry_price', type: 'numeric', precision: 20, scale: 8, nullable: true })
  entryPrice?: number;

  @Column({ name: 'exit_price', type: 'numeric', precision: 20, scale: 8, nullable: true })
  exitPrice?: number;

  @Column({ type: 'numeric', precision: 20, scale: 8, nullable: true })
  quantity?: number;

  @Column({ name: 'stop_loss', type: 'numeric', precision: 20, scale: 8, nullable: true })
  stopLoss?: number;

  @Column({ name: 'take_profit', type: 'numeric', precision: 20, scale: 8, nullable: true })
  takeProfit?: number;

  @Column({ type: 'numeric', precision: 20, scale: 8, nullable: true })
  pnl?: number;

  @Column({ name: 'pnl_pct', type: 'numeric', precision: 8, scale: 4, nullable: true })
  pnlPct?: number;

  @Column({ name: 'fees_total', type: 'numeric', precision: 20, scale: 8, default: 0 })
  feesTotal!: number;

  @Column({ type: 'varchar', length: 20 })
  status!: DbTradeStatus;

  @Column({ name: 'exit_reason', type: 'varchar', length: 30, nullable: true })
  exitReason?: DbExitReason;

  @Column({ name: 'is_paper', default: true })
  isPaper!: boolean;

  @CreateDateColumn({ name: 'opened_at', type: 'timestamptz' })
  openedAt!: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt?: Date;
}
