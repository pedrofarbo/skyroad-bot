'use client';

import { use, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../lib/auth-store';
import { apiFetch } from '../../../lib/api';
import { Navbar } from '../../../components/layout/Navbar';
import Link from 'next/link';
import styles from './strategy.module.css';

interface Strategy {
  id: string;
  name: string;
  type: string;
  symbol: string;
  timeframe: string;
  isActive: boolean;
  isPaper: boolean;
  params: Record<string, unknown>;
  createdAt: string;
}

interface Signal {
  id: string;
  symbol: string;
  side: string;
  signalPrice: number | string;
  stopLoss: number | string;
  takeProfit: number | string;
  confidence?: number | string;
  status: string;
  createdAt: string;
}

export default function StrategyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const init = useAuthStore((s) => s.init);
  const token = useAuthStore((s) => s.token);

  useEffect(() => { init(); }, [init]);

  const { data: strategy } = useQuery<Strategy>({
    queryKey: ['strategy', id],
    queryFn: () => apiFetch(`/strategies/${id}`),
    enabled: !!token,
  });

  const { data: signals = [] } = useQuery<Signal[]>({
    queryKey: ['strategy-signals', id],
    queryFn: () => apiFetch(`/strategies/${id}/signals`),
    enabled: !!token,
    refetchInterval: 15_000,
  });

  const fmt = (v: number | string | undefined, d = 2) =>
    v !== undefined ? Number(v).toFixed(d) : '—';

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <Link href="/strategies" className={styles.back}>← Estratégias</Link>

        {strategy && (
          <div className={styles.header}>
            <div>
              <h1 className={styles.name}>{strategy.name}</h1>
              <div className={styles.meta}>
                <span>{strategy.type}</span>
                <span>{strategy.symbol.replace('USDT', '/USDT')}</span>
                <span>{strategy.timeframe}</span>
                <span className={strategy.isPaper ? styles.paper : styles.live}>
                  {strategy.isPaper ? 'PAPER' : 'LIVE'}
                </span>
                <span className={strategy.isActive ? styles.activeBadge : styles.pausedBadge}>
                  {strategy.isActive ? 'ATIVO' : 'PAUSADO'}
                </span>
              </div>
            </div>
            {Object.keys(strategy.params).length > 0 && (
              <div className={styles.paramsBox}>
                <span className={styles.paramsLabel}>Parâmetros</span>
                <pre className={styles.params}>{JSON.stringify(strategy.params, null, 2)}</pre>
              </div>
            )}
          </div>
        )}

        <h2 className={styles.sectionTitle}>Sinais Gerados ({signals.length})</h2>

        {signals.length === 0 ? (
          <p className={styles.empty}>Nenhum sinal gerado ainda</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Lado</th>
                  <th>Símbolo</th>
                  <th>Preço</th>
                  <th>Stop Loss</th>
                  <th>Take Profit</th>
                  <th>Confiança</th>
                  <th>Status</th>
                  <th>Criado</th>
                </tr>
              </thead>
              <tbody>
                {signals.map((s) => (
                  <tr key={s.id}>
                    <td className={s.side === 'BUY' ? styles.buy : styles.sell}>{s.side}</td>
                    <td className={styles.symbol}>{s.symbol}</td>
                    <td className={styles.mono}>{fmt(s.signalPrice)}</td>
                    <td className={styles.loss}>{fmt(s.stopLoss)}</td>
                    <td className={styles.profit}>{fmt(s.takeProfit)}</td>
                    <td className={styles.muted}>{s.confidence !== undefined ? `${fmt(s.confidence, 0)}%` : '—'}</td>
                    <td>
                      <span className={styles[`status${s.status}` as keyof typeof styles] ?? styles.muted}>
                        {s.status}
                      </span>
                    </td>
                    <td className={styles.muted}>{new Date(s.createdAt).toLocaleString('pt-BR')}</td>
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
