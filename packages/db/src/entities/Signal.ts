import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export type DbSignalSide = 'BUY' | 'SELL';
export type DbSignalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED';

@Entity('signals')
@Index(['strategyId', 'createdAt'])
@Index(['userId', 'createdAt'])
export class Signal {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'strategy_id', type: 'uuid' })
  strategyId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ length: 20 })
  symbol!: string;

  @Column({ type: 'varchar', length: 10 })
  side!: DbSignalSide;

  @Column({ name: 'signal_price', type: 'numeric', precision: 20, scale: 8 })
  signalPrice!: number;

  @Column({ name: 'stop_loss', type: 'numeric', precision: 20, scale: 8 })
  stopLoss!: number;

  @Column({ name: 'take_profit', type: 'numeric', precision: 20, scale: 8 })
  takeProfit!: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
  confidence?: number;

  @Column({ type: 'varchar', length: 20 })
  status!: DbSignalStatus;

  @Column({ name: 'rejection_reason', type: 'varchar', length: 100, nullable: true })
  rejectionReason?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
