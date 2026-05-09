import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1715260000000 implements MigrationInterface {
  name = 'InitialSchema1715260000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" varchar(255) NOT NULL,
        "password_hash" text NOT NULL,
        "role" varchar(20) NOT NULL DEFAULT 'operator',
        "totp_secret_encrypted" text,
        "totp_enabled" boolean NOT NULL DEFAULT false,
        "last_login_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "exchange_connections" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "exchange" varchar(30) NOT NULL,
        "api_key_encrypted" text NOT NULL,
        "api_secret_encrypted" text NOT NULL,
        "is_paper" boolean NOT NULL DEFAULT true,
        "is_active" boolean NOT NULL DEFAULT true,
        "label" varchar(100),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_exchange_connections" PRIMARY KEY ("id"),
        CONSTRAINT "FK_exchange_connections_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" bigserial NOT NULL,
        "user_id" uuid,
        "action" varchar(50) NOT NULL,
        "entity_type" varchar(50),
        "entity_id" uuid,
        "before_json" jsonb,
        "after_json" jsonb,
        "ip_address" inet,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_audit_logs_user_created" ON "audit_logs" ("user_id", "created_at" DESC)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_audit_logs_user_created"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP TABLE "exchange_connections"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
