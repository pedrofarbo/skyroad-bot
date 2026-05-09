# Risk Policy — Skyroad Bot

## Regras Imutáveis (hardcoded, não configuráveis por usuário)

1. **Stop Loss OBRIGATÓRIO** — qualquer sinal sem SL é rejeitado automaticamente
2. **Alavancagem = 1** — zero alavancagem, sempre
3. **Withdrawal na exchange DESABILITADO** — verificar antes de qualquer deploy
4. **Capital por operação ≤ 10% do equity** — limite absoluto de position sizing
5. **NUNCA usar martingale** — proibido em código e em configuração

## Limites Padrão Configuráveis

| Parâmetro | Padrão | Mínimo | Máximo |
|---|---|---|---|
| Risco por trade | 1% | 0.1% | 5% |
| Max trades/dia | 6 | 1 | 20 |
| Max loss diário | -3% | -0.5% | -10% |
| Max loss semanal | -7% | -1% | -20% |
| Max drawdown all-time | -15% | -5% | -50% |
| Cooldown pós-loss | 30min | 0 | 480min |
| Max losses seguidos | 3 | 1 | 10 |

## Circuit Breakers Automáticos

Quando ativados, definem `system:halt=1` no Redis e param novas ordens:
- Drawdown semanal atingiu `-maxWeeklyLossPct`
- Drawdown all-time atingiu `-maxAlltimeDdPct`
- 3 erros de execução consecutivos (API down?)
- WS de market data desconectado por >60s
- Discrepância entre PnL calculado e real >2%

## Critério de Promoção para Live

60+ dias paper trading com:
- Win rate paper ± 10% do backtest
- Max DD paper ≤ backtest × 1.2
- Zero falhas de execução nos últimos 14 dias
- Capital inicial live: R$200 (nunca dinheiro essencial)
