'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { createChart, LineStyle } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, IPriceLine, UTCTimestamp, SeriesMarker, TickMarkType } from 'lightweight-charts';

export interface CandleBarData {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ActiveSignalInfo {
  side: 'BUY' | 'SELL';
  stopLoss: number;
  takeProfit: number;
}

export interface CandleChartHandle {
  updateLiveBar: (bar: CandleBarData) => void;
}

interface CandleChartProps {
  data: CandleBarData[];
  height: number;
  markers?: SeriesMarker<UTCTimestamp>[];
  activeSignal?: ActiveSignalInfo | null;
}

function pad(n: number) { return String(n).padStart(2, '0'); }

function fmtDateTime(ts: UTCTimestamp): string {
  const d = new Date(ts * 1000);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function tickFormatter(ts: UTCTimestamp, type: TickMarkType): string {
  const d = new Date(ts * 1000);
  // TickMarkType: 0=Year, 1=Month, 2=DayOfMonth, 3=Time, 4=TimeWithSeconds
  if ((type as number) <= 1) return `${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  if ((type as number) === 2) return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CandleChart = forwardRef<CandleChartHandle, CandleChartProps>(
  function CandleChart({ data, height = 380, markers, activeSignal }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
    const priceLinesRef = useRef<IPriceLine[]>([]);

    useImperativeHandle(ref, () => ({
      updateLiveBar: (bar) => {
        seriesRef.current?.update(bar);
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      const chart = createChart(containerRef.current, {
        layout: {
          background: { color: '#0d1117' },
          textColor: '#8b949e',
        },
        grid: {
          vertLines: { color: '#21262d' },
          horzLines: { color: '#21262d' },
        },
        crosshair: { mode: 1 },
        localization: { timeFormatter: fmtDateTime },
        timeScale: {
          timeVisible: true,
          secondsVisible: false,
          tickMarkFormatter: tickFormatter,
        },
        width: containerRef.current.clientWidth,
        height,
      });

      const series = chart.addCandlestickSeries({
        upColor: '#3fb950',
        downColor: '#f85149',
        borderVisible: false,
        wickUpColor: '#3fb950',
        wickDownColor: '#f85149',
      });

      chartRef.current = chart;
      seriesRef.current = series;
      priceLinesRef.current = [];

      const ro = new ResizeObserver(() => {
        if (containerRef.current) {
          chart.applyOptions({ width: containerRef.current.clientWidth });
        }
      });
      ro.observe(containerRef.current);

      return () => {
        ro.disconnect();
        chart.remove();
        chartRef.current = null;
        seriesRef.current = null;
        priceLinesRef.current = [];
      };
    }, [height]);

    useEffect(() => {
      if (!seriesRef.current || data.length === 0) return;
      seriesRef.current.setData(data);
      chartRef.current?.timeScale().fitContent();
    }, [data]);

    useEffect(() => {
      if (!seriesRef.current) return;
      seriesRef.current.setMarkers(markers ?? []);
    }, [markers]);

    useEffect(() => {
      if (!seriesRef.current) return;

      priceLinesRef.current.forEach((line) => seriesRef.current?.removePriceLine(line));
      priceLinesRef.current = [];

      if (!activeSignal) return;

      const sl = seriesRef.current.createPriceLine({
        price: activeSignal.stopLoss,
        color: '#f85149',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'SL',
      });

      const tp = seriesRef.current.createPriceLine({
        price: activeSignal.takeProfit,
        color: '#3fb950',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'TP',
      });

      priceLinesRef.current = [sl, tp];
    }, [activeSignal]);

    return <div ref={containerRef} style={{ width: '100%', height }} />;
  },
);
