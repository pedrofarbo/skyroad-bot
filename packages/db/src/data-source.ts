import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from './entities/User';
import { ExchangeConnection } from './entities/ExchangeConnection';
import { AuditLog } from './entities/AuditLog';
import { Candle } from './entities/Candle';
import { Order } from './entities/Order';
import { Trade } from './entities/Trade';
import { Position } from './entities/Position';
import { Strategy } from './entities/Strategy';
import { Signal } from './entities/Signal';

const DATABASE_URL = process.env['DATABASE_URL'];
const isSSL = process.env['DATABASE_SSL'] === 'true';

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: DATABASE_URL,
  ssl: isSSL ? { rejectUnauthorized: false } : false,
  entities: [User, ExchangeConnection, AuditLog, Candle, Order, Trade, Position, Strategy, Signal],
  migrations: [__dirname + '/migrations/*.{js,ts}'],
  migrationsTableName: 'typeorm_migrations',
  synchronize: false,
  logging: process.env['NODE_ENV'] === 'development' ? ['query', 'error'] : ['error'],
});
