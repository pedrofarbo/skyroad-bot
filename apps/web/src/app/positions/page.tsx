'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../lib/auth-store';
import { apiFetch } from '../../lib/api';
import { Navbar } from '../../components/layout/Navbar';
import styles from './positions.module.css';

interface Position {
  userId: string;
  symbol: string;
  quantity: number | string;
  avgEntryPrice?: number | string;
  unrealizedPnl: number | string;
  isPaper: boolean;
  updatedAt: string;
}

export default function PositionsPage() {
  const init = useAuthStore((s) => s.init);
  const token = useAuthStore((s) => s.token);

  useEffect(() => { init(); }, [init]);

  const { data: positions = [], isLoading } = useQuery<Position[]>({
    queryKey: ['positions'],
    queryFn: () => apiFetch('/positions'),
    enabled: !!token,
    refetchInterval: 10_000,
  });

  const fmt = (v: number | string | undefined, d = 4) =>
    v !== undefined ? Number(v).toFixed(d) : '—';

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <h1 className={styles.title}>Posições Abertas</h1>

        {isLoading ? (
          <p className={styles.empty}>Carregando...</p>
        ) : positions.length === 0 ? (
          <p className={styles.empty}>Nenhuma posição aberta</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Símbolo</th>
                  <th>Quantidade</th>
                  <th>Preço Médio</th>
                  <th>PnL Não Realizado</th>
                  <th>Modo</th>
                  <th>Atualizado</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.symbol}>
                    <td className={styles.symbol}>{p.symbol}</td>
                    <td className={styles.mono}>{fmt(p.quantity)}</td>
                    <td className={styles.mono}>{fmt(p.avgEntryPrice, 2)}</td>
                    <td className={Number(p.unrealizedPnl) >= 0 ? styles.profit : styles.loss}>
                      {Number(p.unrealizedPnl) >= 0 ? '+' : ''}
                      {fmt(p.unrealizedPnl, 2)} USDT
                    </td>
                    <td>
                      <span className={p.isPaper ? styles.paper : styles.live}>
                        {p.isPaper ? 'PAPER' : 'LIVE'}
                      </span>
                    </td>
                    <td className={styles.muted}>{new Date(p.updatedAt).toLocaleString('pt-BR')}</td>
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
