# Skyroad Bot

Sistema de trading automático para BTC/USDT, ETH/USDT e PAXG/USDT (proxy de ouro).

> **Aviso:** Trading automático não garante lucro. Opere com capital que pode perder.
> Mínimo 60 dias de paper trading antes de qualquer dinheiro real.

## Stack

- **Backend:** NestJS 11 + TypeORM + PostgreSQL + Redis + BullMQ
- **Frontend:** Next.js 15 + CSS Modules + lightweight-charts
- **Exchange:** Binance Testnet (MVP) → Binance Live
- **Monorepo:** pnpm + Turborepo

## Pré-requisitos

- Node.js 22+
- pnpm 11+
- Docker + Docker Compose

## Setup inicial

```bash
# 1. Clonar
git clone https://github.com/pedrofarbo/skyroad-bot.git
cd skyroad-bot

# 2. Instalar dependências
pnpm install

# 3. Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com suas configurações

# 4. Subir infraestrutura local
docker compose -f infra/docker-compose.dev.yml up -d

# 5. Rodar migrations
pnpm db:migrate

# 6. Iniciar em dev
pnpm dev
```

Acesse:
- **Web:** http://localhost:3000
- **API:** http://localhost:3001
- **API Health:** http://localhost:3001/api/v1/health

## Comandos

| Comando | Descrição |
|---|---|
| `pnpm dev` | Inicia web + api em modo watch |
| `pnpm build` | Build de produção |
| `pnpm test` | Roda todos os testes |
| `pnpm lint` | Lint em todos os packages |
| `pnpm typecheck` | Type check em todos os packages |
| `pnpm db:migrate` | Roda migrations pendentes |
| `pnpm db:generate` | Gera nova migration |

## Estrutura

```
apps/
  api/          NestJS — REST + WS + Workers
  web/          Next.js — Dashboard
packages/
  core/         Tipos + Zod schemas + constantes
  db/           TypeORM entities + migrations
  strategies/   Estratégias plugáveis (Fase 4)
  exchanges/    Adapters Binance + Paper (Fase 2–3)
  risk/         Risk Engine (Fase 6)
  indicators/   Indicadores técnicos (Fase 4)
  backtester/   Backtesting (Fase 7)
infra/
  docker-compose.dev.yml
docs/
  ARCHITECTURE.md
  RUNBOOK.md
  RISK_POLICY.md
  INCIDENTS.md
```

## Fases de Desenvolvimento

| Fase | Status | Descrição |
|---|---|---|
| 1 — Infra Base | ✅ | Monorepo, auth, health endpoint |
| 2 — Binance WS | 🔲 | Market data worker, candles |
| 3 — Paper Trading | 🔲 | PaperAdapter, ordens simuladas |
| 4 — Estratégias | 🔲 | EMA+RSI, strategy worker |
| 5 — Dashboard | 🔲 | Charts, UI completa |
| 6 — Risk Engine | 🔲 | Camadas de proteção |
| 7 — Backtest | 🔲 | Histórico, métricas |
| 8 — Hardening | 🔲 | Telegram, 2FA, observabilidade |
| 9 — Paper Prod | 🔲 | 60+ dias paper em produção |
| 10 — Live | 🔲 | Dinheiro real (R$200 inicial) |

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md)
- [Política de Risco](docs/RISK_POLICY.md)
- [Runbook de Incidentes](docs/RUNBOOK.md)
- [Log de Incidentes](docs/INCIDENTS.md)
