import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrdersTradesPositions1715260200000 implements MigrationInterface {
  name = 'AddOrdersTradesPositions1715260200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id"               uuid           NOT NULL DEFAULT gen_random_uuid(),
        "signal_id"        uuid,
        "user_id"          uuid           NOT NULL,
        "client_order_id"  varchar(100)   NOT NULL,
        "exchange_order_id" varchar(100),
        "symbol"           varchar(20)    NOT NULL,
        "side"             varchar(10)    NOT NULL,
        "type"             varchar(20)    NOT NULL,
        "status"           varchar(20)    NOT NULL,
        "price"            numeric(20,8),
        "stop_price"       numeric(20,8),
        "quantity"         numeric(20,8)  NOT NULL,
        "filled_quantity"  numeric(20,8)  NOT NULL DEFAULT 0,
        "avg_fill_price"   numeric(20,8),
        "fee"              numeric(20,8)  NOT NULL DEFAULT 0,
        "fee_asset"        varchar(10),
        "is_paper"         boolean        NOT NULL DEFAULT true,
        "raw_response"     jsonb,
        "created_at"       timestamptz    NOT NULL DEFAULT now(),
        "updated_at"       timestamptz    NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_orders_client_order_id" UNIQUE ("client_order_id"),
        CONSTRAINT "PK_orders" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_orders_symbol_created" ON "orders" ("symbol", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_orders_status_created" ON "orders" ("status", "created_at" DESC)`,
    );

    await queryRunner.query(`
      CREATE TABLE "trades" (
        "id"             uuid           NOT NULL DEFAULT gen_random_uuid(),
        "user_id"        uuid           NOT NULL,
        "strategy_id"    uuid,
        "symbol"         varchar(20)    NOT NULL,
        "side"           varchar(10)    NOT NULL,
        "entry_order_id" uuid,
        "exit_order_id"  uuid,
        "entry_price"    numeric(20,8),
        "exit_price"     numeric(20,8),
        "quantity"       numeric(20,8),
        "stop_loss"      numeric(20,8),
        "take_profit"    numeric(20,8),
        "pnl"            numeric(20,8),
        "pnl_pct"        numeric(8,4),
        "fees_total"     numeric(20,8)  NOT NULL DEFAULT 0,
        "status"         varchar(20)    NOT NULL,
        "exit_reason"    varchar(30),
        "is_paper"       boolean        NOT NULL DEFAULT true,
        "opened_at"      timestamptz    NOT NULL DEFAULT now(),
        "closed_at"      timestamptz,
        CONSTRAINT "PK_trades" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_trades_user_opened" ON "trades" ("user_id", "opened_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_trades_open" ON "trades" ("status") WHERE status = 'OPEN'`,
    );

    await queryRunner.query(`
      CREATE TABLE "positions" (
        "user_id"          uuid           NOT NULL,
        "symbol"           varchar(20)    NOT NULL,
        "quantity"         numeric(20,8)  NOT NULL DEFAULT 0,
        "avg_entry_price"  numeric(20,8),
        "unrealized_pnl"   numeric(20,8)  NOT NULL DEFAULT 0,
        "is_paper"         boolean        NOT NULL DEFAULT true,
        "updated_at"       timestamptz    NOT NULL DEFAULT now(),
        CONSTRAINT "PK_positions" PRIMARY KEY ("user_id", "symbol")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "positions"`);
    await queryRunner.query(`DROP TABLE "trades"`);
    await queryRunner.query(`DROP INDEX "IDX_orders_status_created"`);
    await queryRunner.query(`DROP INDEX "IDX_orders_symbol_created"`);
    await queryRunner.query(`DROP TABLE "orders"`);
  }
}
