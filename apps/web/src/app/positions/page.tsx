'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../lib/auth-store';
import { apiFetch } from '../../lib/api';
import { useSocket } from '../../hooks/useSocket';
import { Navbar } from '../../components/layout/Navbar';
import { toast } from 'sonner';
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

interface WsPosition {
  userId: string;
  symbol: string;
  quantity: number;
  avgEntryPrice?: number;
  unrealizedPnl: number;
  isPaper: boolean;
  updatedAt: string | Date;
}

export default function PositionsPage() {
  const init = useAuthStore((s) => s.init);
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  const [closingSymbol, setClosingSymbol] = useState<string | null>(null);

  useEffect(() => { init(); }, [init]);

  const { socket } = useSocket(token);

  const { data: positions = [], isLoading } = useQuery<Position[]>({
    queryKey: ['positions'],
    queryFn: () => apiFetch('/positions'),
    enabled: !!token,
  });

  // Merge live WS positions (fresh PnL) with DB rows (preserve updatedAt)
  useEffect(() => {
    if (!socket) return;

    socket.on('positions', (live: WsPosition[]) => {
      qc.setQueryData<Position[]>(['positions'], (prev = []) => {
        const liveMap = new Map(live.map((p) => [p.symbol, p]));
        const merged: Position[] = prev.map((p) => {
          const l = liveMap.get(p.symbol);
          if (!l) return p;
          const updated: Position = {
            ...p,
            quantity: l.quantity,
            unrealizedPnl: l.unrealizedPnl,
            updatedAt: String(l.updatedAt),
          };
          if (l.avgEntryPrice !== undefined) updated.avgEntryPrice = l.avgEntryPrice;
          return updated;
        });
        for (const l of live) {
          if (!merged.find((p) => p.symbol === l.symbol)) {
            const entry: Position = {
              userId: l.userId,
              symbol: l.symbol,
              quantity: l.quantity,
              unrealizedPnl: l.unrealizedPnl,
              isPaper: l.isPaper,
              updatedAt: String(l.updatedAt),
            };
            if (l.avgEntryPrice !== undefined) entry.avgEntryPrice = l.avgEntryPrice;
            merged.push(entry);
          }
        }
        return merged;
      });
    });

    return () => { socket.off('positions'); };
  }, [socket, qc]);

  const closeMutation = useMutation({
    mutationFn: (symbol: string) =>
      apiFetch(`/positions/${symbol}/close`, { method: 'POST' }),
    onSuccess: (_, symbol) => {
      void qc.invalidateQueries({ queryKey: ['positions'] });
      setClosingSymbol(null);
      toast.success(`Encerramento de ${symbol} enviado — aguardando próximo candle`);
    },
    onError: (err: Error) => {
      toast.error(err.message ?? 'Erro ao encerrar posição');
    },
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
                  <th>Último Fill</th>
                  <th></th>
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
                    <td className={styles.muted}>
                      {new Date(p.updatedAt).toLocaleString('pt-BR')}
                    </td>
                    <td className={styles.actionCell}>
                      {closingSymbol === p.symbol ? (
                        <div className={styles.confirmWrap}>
                          <span className={styles.confirmText}>Encerrar posição?</span>
                          <button
                            className={styles.confirmBtn}
                            onClick={() => closeMutation.mutate(p.symbol)}
                            disabled={closeMutation.isPending}
                          >
                            {closeMutation.isPending ? '...' : 'Confirmar'}
                          </button>
                          <button
                            className={styles.cancelBtn}
                            onClick={() => setClosingSymbol(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          className={styles.closeBtn}
                          onClick={() => setClosingSymbol(p.symbol)}
                        >
                          Encerrar
                        </button>
                      )}
                    </td>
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
