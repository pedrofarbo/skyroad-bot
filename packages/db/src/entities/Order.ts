import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type DbOrderSide = 'BUY' | 'SELL';
export type DbOrderType = 'MARKET' | 'LIMIT' | 'STOP_LOSS_LIMIT';
export type DbOrderStatus =
  | 'NEW'
  | 'FILLED'
  | 'PARTIALLY_FILLED'
  | 'CANCELED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'ERROR';

@Entity('orders')
@Index(['symbol', 'createdAt'])
@Index(['status', 'createdAt'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'signal_id', type: 'uuid', nullable: true })
  signalId?: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'client_order_id', unique: true, length: 100 })
  clientOrderId!: string;

  @Column({ name: 'exchange_order_id', length: 100, nullable: true })
  exchangeOrderId?: string;

  @Column({ length: 20 })
  symbol!: string;

  @Column({ type: 'varchar', length: 10 })
  side!: DbOrderSide;

  @Column({ type: 'varchar', length: 20 })
  type!: DbOrderType;

  @Column({ type: 'varchar', length: 20 })
  status!: DbOrderStatus;

  @Column({ type: 'numeric', precision: 20, scale: 8, nullable: true })
  price?: number;

  @Column({ name: 'stop_price', type: 'numeric', precision: 20, scale: 8, nullable: true })
  stopPrice?: number;

  @Column({ type: 'numeric', precision: 20, scale: 8 })
  quantity!: number;

  @Column({ name: 'filled_quantity', type: 'numeric', precision: 20, scale: 8, default: 0 })
  filledQuantity!: number;

  @Column({ name: 'avg_fill_price', type: 'numeric', precision: 20, scale: 8, nullable: true })
  avgFillPrice?: number;

  @Column({ type: 'numeric', precision: 20, scale: 8, default: 0 })
  fee!: number;

  @Column({ name: 'fee_asset', length: 10, nullable: true })
  feeAsset?: string;

  @Column({ name: 'is_paper', default: true })
  isPaper!: boolean;

  @Column({ name: 'raw_response', type: 'jsonb', nullable: true })
  rawResponse?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
