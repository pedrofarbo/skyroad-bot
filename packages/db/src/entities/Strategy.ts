import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type DbStrategyStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';

@Entity('strategies')
@Index(['userId', 'isActive'])
export class Strategy {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ length: 60 })
  name!: string;

  @Column({ length: 40 })
  type!: string;

  @Column({ length: 20 })
  symbol!: string;

  @Column({ length: 10 })
  timeframe!: string;

  @Column({ type: 'jsonb', default: '{}' })
  params!: Record<string, unknown>;

  @Column({ name: 'is_active', default: false })
  isActive!: boolean;

  @Column({ name: 'is_paper', default: true })
  isPaper!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
