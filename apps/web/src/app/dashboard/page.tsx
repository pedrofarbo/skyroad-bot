'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../lib/auth-store';
import { apiFetch } from '../../lib/api';
import { useSocket } from '../../hooks/useSocket';
import { Navbar } from '../../components/layout/Navbar';
import { KillSwitchButton } from '../../components/controls/KillSwitchButton';
import { CandleChart } from '../../components/charts/CandleChart';
import type { CandleBarData } from '../../components/charts/CandleChart';
import type { UTCTimestamp } from 'lightweight-charts';
import styles from './dashboard.module.css';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'PAXGUSDT'] as const;
type Symbol = (typeof SYMBOLS)[number];

interface ApiCandle {
  symbol: string;
  timeframe: string;
  openTime: string;
  open: number | string;
  high: number | string;
  low: number | string;
  close: number | string;
  volume: number | string;
}

interface Position {
  userId: string;
  symbol: string;
  quantity: number | string;
  avgEntryPrice?: number | string;
  unrealizedPnl: number | string;
}

interface Signal {
  id: string;
  symbol: string;
  side: string;
  signalPrice: number | string;
  confidence?: number | string;
  createdAt: string;
}

function toBar(c: ApiCandle): CandleBarData {
  return {
    time: Math.floor(new Date(c.openTime).getTime() / 1000) as UTCTimestamp,
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
  };
}

export default function DashboardPage() {
  const [symbol, setSymbol] = useState<Symbol>('BTCUSDT');
  const [halted, setHalted] = useState(false);
  const [liveBar, setLiveBar] = useState<CandleBarData | undefined>();

  const token = useAuthStore((s) => s.token);
  const init = useAuthStore((s) => s.init);
  const { socket, connected } = useSocket(token);

  useEffect(() => {
    init();
  }, [init]);

  // Fetch historical candles
  const { data: candles = [] } = useQuery<CandleBarData[]>({
    queryKey: ['candles', symbol],
    queryFn: async () => {
      const data = await apiFetch<ApiCandle[]>(
        `/candles?symbol=${symbol}&timeframe=15m&limit=200`,
      );
      return data.map(toBar);
    },
    enabled: !!token,
    refetchInterval: false,
  });

  const { data: positions = [] } = useQuery<Position[]>({
    queryKey: ['positions'],
    queryFn: () => apiFetch('/positions'),
    enabled: !!token,
    refetchInterval: 10_000,
  });

  const { data: signals = [] } = useQuery<Signal[]>({
    queryKey: ['signals'],
    queryFn: () => apiFetch('/signals/recent'),
    enabled: !!token,
    refetchInterval: 10_000,
  });

  // Fetch system status
  useQuery<{ halted: boolean }>({
    queryKey: ['system'],
    queryFn: () => apiFetch('/system/status'),
    enabled: !!token,
    refetchInterval: 5_000,
    select: (data) => { setHalted(data.halted); return data; },
  });

  // Subscribe to live candle events from WebSocket
  useEffect(() => {
    if (!socket) return;

    socket.on('candle', (candle: ApiCandle) => {
      if (candle.symbol === symbol && candle.timeframe === '15m') {
        setLiveBar(toBar(candle));
      }
    });

    socket.on('system', (evt: { halted: boolean }) => {
      setHalted(evt.halted);
    });

    return () => {
      socket.off('candle');
      socket.off('system');
    };
  }, [socket, symbol]);

  const lastPrice = candles[candles.length - 1]?.close ?? 0;

  return (
    <div className={styles.root}>
      <Navbar wsConnected={connected} />

      <div className={styles.topBar}>
        <div className={styles.symbolPicker}>
          {SYMBOLS.map((s) => (
            <button
              key={s}
              className={symbol === s ? styles.symbolActive : styles.symbolBtn}
              onClick={() => setSymbol(s)}
            >
              {s.replace('USDT', '/USDT')}
            </button>
          ))}
        </div>
        <div className={styles.topBarRight}>
          <span className={halted ? styles.haltBadge : styles.activeBadge}>
            {halted ? 'HALTED' : 'ACTIVE'}
          </span>
          <KillSwitchButton halted={halted} onToggle={setHalted} />
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.main}>
          <div className={styles.priceRow}>
            <span className={styles.symbolLabel}>{symbol.replace('USDT', '/USDT')}</span>
            <span className={styles.price}>${Number(lastPrice).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            <span className={styles.timeframeBadge}>15m</span>
          </div>
          <CandleChart data={candles} liveBar={liveBar} height={400} />
        </div>

        <aside className={styles.sidebar}>
          <section className={styles.sideSection}>
            <h3 className={styles.sectionTitle}>Posições Abertas</h3>
            {positions.length === 0 ? (
              <p className={styles.empty}>Nenhuma posição</p>
            ) : (
              <ul className={styles.posList}>
                {positions.map((p) => (
                  <li key={p.symbol} className={styles.posItem}>
                    <span className={styles.posSymbol}>{p.symbol}</span>
                    <span>{Number(p.quantity).toFixed(4)}</span>
                    <span className={Number(p.unrealizedPnl) >= 0 ? styles.profit : styles.loss}>
                      {Number(p.unrealizedPnl) >= 0 ? '+' : ''}
                      {Number(p.unrealizedPnl).toFixed(2)} USDT
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.sideSection}>
            <h3 className={styles.sectionTitle}>Últimos Sinais</h3>
            {signals.length === 0 ? (
              <p className={styles.empty}>Aguardando sinais</p>
            ) : (
              <ul className={styles.signalList}>
                {signals.slice(0, 8).map((s) => (
                  <li key={s.id} className={styles.signalItem}>
                    <span className={s.side === 'BUY' ? styles.buy : styles.sell}>{s.side}</span>
                    <span>{s.symbol.replace('USDT', '')}</span>
                    <span className={styles.signalPrice}>${Number(s.signalPrice).toFixed(2)}</span>
                    {s.confidence !== undefined && (
                      <span className={styles.conf}>{Number(s.confidence).toFixed(0)}%</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
