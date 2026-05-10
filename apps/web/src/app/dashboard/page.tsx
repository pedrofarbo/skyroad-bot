'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { useRequireAuth } from '../../hooks/useRequireAuth';
import { useSocket } from '../../hooks/useSocket';
import { Navbar } from '../../components/layout/Navbar';
import { KillSwitchButton } from '../../components/controls/KillSwitchButton';
import { CandleChart } from '../../components/charts/CandleChart';
import type { CandleBarData, CandleChartHandle, ActiveSignalInfo } from '../../components/charts/CandleChart';
import type { SeriesMarker, UTCTimestamp } from 'lightweight-charts';
import { useState } from 'react';
import styles from './dashboard.module.css';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'PAXGUSDT'] as const;
type Symbol = (typeof SYMBOLS)[number];

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] as const;
type Timeframe = (typeof TIMEFRAMES)[number];

const TF_MS: Record<string, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

function floorToTf(timestampMs: number, tf: string): UTCTimestamp {
  const tfMs = TF_MS[tf] ?? 60_000;
  return (Math.floor(timestampMs / tfMs) * (tfMs / 1000)) as UTCTimestamp;
}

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
  strategyId: string;
  symbol: string;
  side: string;
  signalPrice: number | string;
  stopLoss: number | string;
  takeProfit: number | string;
  confidence?: number | string;
  createdAt: string;
}

interface Strategy {
  id: string;
  name: string;
  symbol: string;
  timeframe: string;
  isActive: boolean;
}

interface BotTick {
  strategyId: string;
  strategyName: string;
  symbol: string;
  timeframe: string;
  price: number;
  indicators: Record<string, number> | null;
  hasSignal: boolean;
  reason: string;
  timestamp: string;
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
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [halted, setHalted] = useState(false);
  const [botTicks, setBotTicks] = useState<BotTick[]>([]);
  const chartRef = useRef<CandleChartHandle>(null);
  const qc = useQueryClient();

  const { token, initialized } = useRequireAuth();
  const { socket, connected } = useSocket(token);

  const { data: candles = [] } = useQuery<CandleBarData[]>({
    queryKey: ['candles', symbol, timeframe],
    queryFn: async () => {
      const data = await apiFetch<ApiCandle[]>(
        `/candles?symbol=${symbol}&timeframe=${timeframe}&limit=200`,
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
    refetchInterval: false,
  });

  const { data: sidebarSignals = [] } = useQuery<Signal[]>({
    queryKey: ['signals'],
    queryFn: () => apiFetch('/signals/recent?limit=20'),
    enabled: !!token,
    refetchInterval: false,
  });

  const { data: chartSignals = [] } = useQuery<Signal[]>({
    queryKey: ['signals-chart', symbol],
    queryFn: () => apiFetch(`/signals/recent?symbol=${symbol}&limit=200`),
    enabled: !!token,
    refetchInterval: false,
  });

  const { data: strategies = [] } = useQuery<Strategy[]>({
    queryKey: ['strategies'],
    queryFn: () => apiFetch('/strategies'),
    enabled: !!token,
    refetchInterval: 60_000,
  });

  const { data: systemData } = useQuery<{ halted: boolean }>({
    queryKey: ['system'],
    queryFn: () => apiFetch('/system/status'),
    enabled: !!token,
    refetchInterval: false,
  });

  useEffect(() => {
    if (systemData !== undefined) setHalted(systemData.halted);
  }, [systemData]);

  const activeStrategyIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of strategies) {
      if (s.isActive && s.symbol === symbol) ids.add(s.id);
    }
    return ids;
  }, [strategies, symbol]);

  const markers = useMemo<SeriesMarker<UTCTimestamp>[]>(() => {
    return chartSignals
      .filter((s) => activeStrategyIds.has(s.strategyId))
      .map((s) => ({
        time: floorToTf(new Date(s.createdAt).getTime(), timeframe),
        position: s.side === 'BUY' ? ('belowBar' as const) : ('aboveBar' as const),
        shape: s.side === 'BUY' ? ('arrowUp' as const) : ('arrowDown' as const),
        color: s.side === 'BUY' ? '#3fb950' : '#f85149',
        text: `$${Number(s.signalPrice).toFixed(0)}`,
        id: s.id,
      }))
      .sort((a, b) => (a.time as number) - (b.time as number));
  }, [chartSignals, activeStrategyIds, timeframe]);

  const activeSignal = useMemo<ActiveSignalInfo | null>(() => {
    const sig = chartSignals.find((s) => activeStrategyIds.has(s.strategyId));
    if (!sig) return null;
    return {
      side: sig.side as 'BUY' | 'SELL',
      stopLoss: Number(sig.stopLoss),
      takeProfit: Number(sig.takeProfit),
    };
  }, [chartSignals, activeStrategyIds]);

  useEffect(() => {
    if (!socket) return;

    socket.on('candle', (candle: ApiCandle) => {
      if (candle.symbol === symbol && candle.timeframe === timeframe) {
        chartRef.current?.updateLiveBar(toBar(candle));
      }
    });

    socket.on('positions', (data: Position[]) => {
      qc.setQueryData<Position[]>(['positions'], data);
    });

    socket.on('signal', (sig: Signal) => {
      if (sig.symbol === symbol) {
        void qc.invalidateQueries({ queryKey: ['signals-chart', symbol] });
      }
      void qc.invalidateQueries({ queryKey: ['signals'] });
    });

    socket.on('system', (evt: { halted: boolean }) => {
      setHalted(evt.halted);
    });

    socket.on('engine:tick', (tick: BotTick) => {
      setBotTicks((prev) => [tick, ...prev].slice(0, 20));
    });

    return () => {
      socket.off('candle');
      socket.off('positions');
      socket.off('signal');
      socket.off('system');
      socket.off('engine:tick');
    };
  }, [socket, symbol, timeframe, qc]);

  const lastPrice = candles[candles.length - 1]?.close ?? 0;

  if (!initialized) return null;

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
            <span className={styles.price}>
              ${Number(lastPrice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <div className={styles.tfPicker}>
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  className={timeframe === tf ? styles.tfActive : styles.tfBtn}
                  onClick={() => setTimeframe(tf)}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
          <CandleChart
            ref={chartRef}
            data={candles}
            height={400}
            markers={markers}
            activeSignal={activeSignal}
          />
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
            {sidebarSignals.length === 0 ? (
              <p className={styles.empty}>Aguardando sinais</p>
            ) : (
              <ul className={styles.signalList}>
                {sidebarSignals.slice(0, 8).map((s) => (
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

          <section className={styles.sideSection}>
            <h3 className={styles.sectionTitle}>Atividade do Bot</h3>
            {(() => {
              const visibleTicks = botTicks.filter((t) => activeStrategyIds.has(t.strategyId));
              if (activeStrategyIds.size === 0) {
                return <p className={styles.empty}>Nenhuma estratégia ativa para {symbol.replace('USDT', '/USDT')}</p>;
              }
              if (visibleTicks.length === 0) {
                return <p className={styles.empty}>Aguardando próximo candle fechado…</p>;
              }
              return (
                <ul className={styles.botFeed}>
                  {visibleTicks.map((t, i) => {
                    const time = new Date(t.timestamp).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const ind = t.indicators;
                    return (
                      <li
                        key={i}
                        className={t.hasSignal ? `${styles.botTick} ${styles.botTickSignal}` : styles.botTick}
                      >
                        <div className={styles.botTickHeader}>
                          <span className={styles.botTickTime}>{time}</span>
                          <span className={styles.botTickSymbol}>{t.strategyName}</span>
                          {t.hasSignal && <span className={styles.botTickSignalBadge}>SINAL</span>}
                        </div>
                        {ind && (
                          <div className={styles.botTickIndicators}>
                            {ind['rsi'] !== undefined && <>RSI {ind['rsi'].toFixed(1)}</>}
                            {ind['ema9'] !== undefined && <> · EMA9 {Number(ind['ema9']).toLocaleString('en-US', { maximumFractionDigits: 0 })}</>}
                            {ind['ema21'] !== undefined && <> · EMA21 {Number(ind['ema21']).toLocaleString('en-US', { maximumFractionDigits: 0 })}</>}
                            {ind['bbLower'] !== undefined && <> · BB↓ {Number(ind['bbLower']).toLocaleString('en-US', { maximumFractionDigits: 0 })}</>}
                            {ind['bbMiddle'] !== undefined && <> · BB~ {Number(ind['bbMiddle']).toLocaleString('en-US', { maximumFractionDigits: 0 })}</>}
                            {ind['macd'] !== undefined && <> · MACD {ind['macd'].toFixed(2)}</>}
                            {ind['macdSignal'] !== undefined && <> / {ind['macdSignal'].toFixed(2)}</>}
                          </div>
                        )}
                        <div className={styles.botTickReason}>{t.reason}</div>
                      </li>
                    );
                  })}
                </ul>
              );
            })()}
          </section>
        </aside>
      </div>
    </div>
  );
}
