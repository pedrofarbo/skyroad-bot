# Runbook — Skyroad Bot

## Incidente 1: Sistema travado / não gera trades

1. Verificar `system:halt` no Redis: `redis-cli GET system:halt`
2. Se `1`: verificar qual circuit breaker disparou nos logs
3. Resolver causa raiz, depois: `POST /api/v1/system/resume`

## Incidente 2: WS market data desconectado

1. Verificar logs do market-data worker: `heroku logs --tail -a skyroad-api`
2. O worker faz reconnect automático (exponential backoff, max 5 tentativas)
3. Se não reconectar em 5min: reiniciar worker manualmente
4. Verificar status da Binance: https://www.binancezh.io/en/activity/systemStatus

## Incidente 3: Ordens duplicadas

1. Verificar `client_order_id` nos logs — deve ser único por sinal
2. Consultar `orders` table: `SELECT * FROM orders WHERE client_order_id = '...'`
3. Idempotência via Redis key `order:idempotency:{id}` (TTL 5min)
4. Se duplicata confirmada: cancelar manualmente na exchange

## Incidente 4: Discrepância de P&L

1. Circuit breaker dispara quando >2% de discrepância
2. Comparar `trades` table com posições reais na exchange
3. Verificar fees não contabilizadas
4. Corrigir manualmente e resumir

## Incidente 5: API de trading inacessível

1. `POST /api/v1/system/halt` imediatamente
2. Verificar posições abertas na exchange diretamente
3. Fechar posições manualmente se necessário
4. Só resumir após API estável por 30min

## Incidente 6: Perda de conexão com DB

1. Workers param automaticamente de aceitar novos sinais
2. Verificar conexão: `psql $DATABASE_URL -c "SELECT 1"`
3. Verificar logs do Postgres
4. Após restaurar: `pnpm db:migrate` para garantir schema OK

## Incidente 7: Drawdown diário atingiu limite

1. Sistema pausa automaticamente (halt)
2. Não tentar resumir no mesmo dia — respeitar cooldown
3. Analisar trades do dia nos logs
4. Resumir no dia seguinte após análise

## Incidente 8: Erro de criptografia de API key

1. `APP_ENCRYPTION_KEY` mudou? NUNCA mudar em produção sem re-criptografar todas as keys
2. Verificar variável de ambiente: `heroku config:get APP_ENCRYPTION_KEY`
3. Re-criptografar: atualizar ExchangeConnection via endpoint admin

## Incidente 9: Rate limit da Binance

1. HTTP 429 nos logs
2. Verificar `X-MBX-USED-WEIGHT-1M` — não ultrapassar 1200
3. Reduzir frequência de polls REST
4. WS não tem rate limit de mesma forma — preferir sempre WS

## Incidente 10: Deploy falhou em produção

1. Verificar CI: todos os jobs passaram?
2. Fazer rollback: `heroku rollback -a skyroad-api`
3. Identificar commit problemático no log
4. Fix → PR → CI → deploy

---

## Contato de Emergência

- Telegram bot: `/halt` para parar imediatamente
- Email configurado em `ALERT_EMAIL` env var

## Notas Importantes

- **Withdrawal na Binance DEVE estar DESABILITADO** — verificar sempre que criar nova API key
- **IP Whitelist** — ativar após ter IP fixo de produção
- **Backup diário do DB** — verificar S3/Backblaze todo domingo
