import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCandles1715260100000 implements MigrationInterface {
  name = 'AddCandles1715260100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Partitioned table — TypeORM won't manage partitions, we create manually
    await queryRunner.query(`
      CREATE TABLE "candles" (
        "symbol"     varchar(20)     NOT NULL,
        "timeframe"  varchar(10)     NOT NULL,
        "open_time"  timestamptz     NOT NULL,
        "open"       numeric(20,8)   NOT NULL,
        "high"       numeric(20,8)   NOT NULL,
        "low"        numeric(20,8)   NOT NULL,
        "close"      numeric(20,8)   NOT NULL,
        "volume"     numeric(28,8)   NOT NULL,
        "close_time" timestamptz,
        CONSTRAINT "PK_candles" PRIMARY KEY ("symbol", "timeframe", "open_time")
      ) PARTITION BY RANGE (open_time)
    `);

    // Create initial partitions (2024 and 2025 monthly, plus current year)
    await queryRunner.query(`
      CREATE TABLE candles_2024 PARTITION OF candles
        FOR VALUES FROM ('2024-01-01') TO ('2025-01-01')
    `);
    await queryRunner.query(`
      CREATE TABLE candles_2025 PARTITION OF candles
        FOR VALUES FROM ('2025-01-01') TO ('2026-01-01')
    `);
    await queryRunner.query(`
      CREATE TABLE candles_2026 PARTITION OF candles
        FOR VALUES FROM ('2026-01-01') TO ('2027-01-01')
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_candles_symbol_tf_time"
        ON candles ("symbol", "timeframe", "open_time" DESC)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS candles_2026`);
    await queryRunner.query(`DROP TABLE IF EXISTS candles_2025`);
    await queryRunner.query(`DROP TABLE IF EXISTS candles_2024`);
    await queryRunner.query(`DROP TABLE IF EXISTS candles`);
  }
}
