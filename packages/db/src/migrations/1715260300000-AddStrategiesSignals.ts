import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStrategiesSignals1715260300000 implements MigrationInterface {
  name = 'AddStrategiesSignals1715260300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "strategies" (
        "id"          uuid          NOT NULL DEFAULT gen_random_uuid(),
        "user_id"     uuid          NOT NULL,
        "name"        varchar(60)   NOT NULL,
        "type"        varchar(40)   NOT NULL,
        "symbol"      varchar(20)   NOT NULL,
        "timeframe"   varchar(10)   NOT NULL,
        "params"      jsonb         NOT NULL DEFAULT '{}',
        "is_active"   boolean       NOT NULL DEFAULT false,
        "is_paper"    boolean       NOT NULL DEFAULT true,
        "created_at"  timestamptz   NOT NULL DEFAULT now(),
        "updated_at"  timestamptz   NOT NULL DEFAULT now(),
        CONSTRAINT "PK_strategies" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_strategies_user_active" ON "strategies" ("user_id", "is_active")`,
    );

    await queryRunner.query(`
      CREATE TABLE "signals" (
        "id"               uuid          NOT NULL DEFAULT gen_random_uuid(),
        "strategy_id"      uuid          NOT NULL,
        "user_id"          uuid          NOT NULL,
        "symbol"           varchar(20)   NOT NULL,
        "side"             varchar(10)   NOT NULL,
        "signal_price"     numeric(20,8) NOT NULL,
        "stop_loss"        numeric(20,8) NOT NULL,
        "take_profit"      numeric(20,8) NOT NULL,
        "confidence"       numeric(5,2),
        "status"           varchar(20)   NOT NULL DEFAULT 'PENDING',
        "rejection_reason" varchar(100),
        "metadata"         jsonb,
        "created_at"       timestamptz   NOT NULL DEFAULT now(),
        CONSTRAINT "PK_signals" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_signals_strategy_created" ON "signals" ("strategy_id", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_signals_user_created" ON "signals" ("user_id", "created_at" DESC)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_signals_user_created"`);
    await queryRunner.query(`DROP INDEX "IDX_signals_strategy_created"`);
    await queryRunner.query(`DROP TABLE "signals"`);
    await queryRunner.query(`DROP INDEX "IDX_strategies_user_active"`);
    await queryRunner.query(`DROP TABLE "strategies"`);
  }
}
