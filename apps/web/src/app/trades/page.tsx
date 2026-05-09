'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../lib/auth-store';
import { apiFetch } from '../../lib/api';
import { Navbar } from '../../components/layout/Navbar';
import styles from './trades.module.css';

interface Trade {
  id: string;
  symbol: string;
  side: string;
  status: string;
  entryPrice?: number | string;
  exitPrice?: number | string;
  quantity?: number | string;
  pnl?: number | string;
  pnlPct?: number | string;
  exitReason?: string;
  openedAt: string;
  closedAt?: string;
}

export default function TradesPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const init = useAuthStore((s) => s.init);
  const token = useAuthStore((s) => s.token);

  useEffect(() => { init(); }, [init]);

  const { data: trades = [], isLoading } = useQuery<Trade[]>({
    queryKey: ['trades', statusFilter],
    queryFn: () =>
      apiFetch(`/trades?limit=100${statusFilter ? `&status=${statusFilter}` : ''}`),
    enabled: !!token,
    refetchInterval: 15_000,
  });

  const fmt = (v: number | string | undefined, decimals = 2) =>
    v !== undefined ? Number(v).toFixed(decimals) : '—';

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <div className={styles.toolbar}>
          <h1 className={styles.title}>Histórico de Trades</h1>
          <div className={styles.filters}>
            {(['', 'OPEN', 'CLOSED'] as const).map((s) => (
              <button
                key={s}
                className={statusFilter === s ? styles.filterActive : styles.filterBtn}
                onClick={() => setStatusFilter(s)}
              >
                {s || 'Todos'}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <p className={styles.loading}>Carregando...</p>
        ) : trades.length === 0 ? (
          <p className={styles.empty}>Nenhum trade encontrado</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Símbolo</th>
                  <th>Lado</th>
                  <th>Status</th>
                  <th>Entrada</th>
                  <th>Saída</th>
                  <th>Qtd</th>
                  <th>P&L</th>
                  <th>P&L %</th>
                  <th>Motivo</th>
                  <th>Abertura</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => (
                  <tr key={t.id}>
                    <td className={styles.symbol}>{t.symbol}</td>
                    <td className={t.side === 'LONG' ? styles.long : styles.short}>{t.side}</td>
                    <td>
                      <span className={t.status === 'OPEN' ? styles.statusOpen : styles.statusClosed}>
                        {t.status}
                      </span>
                    </td>
                    <td className={styles.mono}>{fmt(t.entryPrice, 2)}</td>
                    <td className={styles.mono}>{fmt(t.exitPrice, 2)}</td>
                    <td className={styles.mono}>{fmt(t.quantity, 4)}</td>
                    <td className={t.pnl !== undefined && Number(t.pnl) >= 0 ? styles.profit : styles.loss}>
                      {t.pnl !== undefined ? `${Number(t.pnl) >= 0 ? '+' : ''}${fmt(t.pnl)}` : '—'}
                    </td>
                    <td className={t.pnlPct !== undefined && Number(t.pnlPct) >= 0 ? styles.profit : styles.loss}>
                      {t.pnlPct !== undefined ? `${Number(t.pnlPct) >= 0 ? '+' : ''}${fmt(t.pnlPct)}%` : '—'}
                    </td>
                    <td className={styles.muted}>{t.exitReason ?? '—'}</td>
                    <td className={styles.muted}>{new Date(t.openedAt).toLocaleString('pt-BR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
