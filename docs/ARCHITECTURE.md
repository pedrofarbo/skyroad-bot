# Architecture — Skyroad Bot

## Overview

Monorepo (pnpm + Turborepo) com dois apps principais e seis packages compartilhados.

## Apps

| App | Tecnologia | Porta | Responsabilidade |
|---|---|---|---|
| `apps/api` | NestJS 11 + Fastify | 3001 | REST API, WebSocket Gateway, Workers |
| `apps/web` | Next.js 15 | 3000 | Dashboard, charts, controles |

## Packages

| Package | Responsabilidade |
|---|---|
| `@skyroad/core` | Tipos TypeScript + Zod schemas + constantes compartilhadas |
| `@skyroad/db` | Entidades TypeORM, migrations, DataSource |
| `@skyroad/strategies` | Estratégias plugáveis (EMA+RSI, RSI Mean Rev) |
| `@skyroad/exchanges` | Adapters para Binance e Paper Broker |
| `@skyroad/risk` | Risk Engine com todas as camadas de proteção |
| `@skyroad/indicators` | Wrappers de `technicalindicators` (EMA, RSI, ATR...) |
| `@skyroad/backtester` | Data loader, replay engine, métricas |

## Fluxo de Dados (Produção)

```
Binance WS → MarketDataWorker → Postgres (candles)
                              → Redis pub/sub

Redis pub/sub → StrategyWorker → Signal → fila BullMQ "signals"

fila "signals" → RiskEngine → se aprovado → fila "orders"
                            → se rejeitado → persiste rejection

fila "orders" → ExecutionWorker → Binance REST (placeOrder)
                                → persiste Order + Trade

Trade fechado → NotifierWorker → Telegram + Discord
```

## Infraestrutura Local (dev)

```
docker compose -f infra/docker-compose.dev.yml up -d
  └── postgres:16 (porta 5432)
  └── redis:7     (porta 6379)
  └── pgadmin     (porta 5050, profile: tools)
```

## Variáveis de Ambiente

Ver `.env.example` na raiz para documentação completa.

## Database

PostgreSQL 16 com TypeORM. Migrations em `packages/db/src/migrations/`.

Executar: `pnpm db:migrate`

## Filas (BullMQ)

| Fila | Produtores | Consumidores |
|---|---|---|
| `signals` | StrategyWorker | RiskEngine |
| `orders` | RiskEngine | ExecutionWorker |
| `notifications` | ExecutionWorker, RiskEngine | NotifierWorker |
| `backtests` | API (REST) | BacktestWorker |

## Segurança

- API keys da exchange criptografadas com AES-256-GCM
- JWT com expiração curta (15min access)
- Rate limiting: 60 req/min por IP
- Logs redactam secrets automaticamente (Pino redact)
- Audit log para todas ações críticas

## Fases de Desenvolvimento

Ver [plano de implementação](../IMPLEMENTATION_PLAN.md) e blueprint técnico.
