import { Entity, PrimaryColumn, Column, BeforeInsert, BeforeUpdate } from 'typeorm';

@Entity('positions')
export class Position {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ length: 20 })
  symbol!: string;

  @Column({ type: 'numeric', precision: 20, scale: 8, default: 0 })
  quantity!: number;

  @Column({ name: 'avg_entry_price', type: 'numeric', precision: 20, scale: 8, nullable: true })
  avgEntryPrice?: number;

  @Column({ name: 'unrealized_pnl', type: 'numeric', precision: 20, scale: 8, default: 0 })
  unrealizedPnl!: number;

  @Column({ name: 'is_paper', default: true })
  isPaper!: boolean;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'NOW()' })
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  touch() {
    this.updatedAt = new Date();
  }
}
