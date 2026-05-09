import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import type { Candle, SupportedSymbol, Timeframe } from '@skyroad/core';

const TESTNET_WS_BASE = 'wss://stream.testnet.binance.vision/stream';
const MAX_RECONNECT_ATTEMPTS = 10;
const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const PING_INTERVAL_MS = 20_000;
const PONG_TIMEOUT_MS = 10_000;

export interface BinanceKlinePayload {
  e: string;
  E: number;
  s: string;
  k: {
    t: number;
    T: number;
    s: string;
    i: string;
    o: string;
    c: string;
    h: string;
    l: string;
    v: string;
    x: boolean;
  };
}

export type KlineHandler = (candle: Candle) => void | Promise<void>;

export class BinanceWebSocketManager extends EventEmitter {
  private ws: WebSocket | null = null;
  private pingTimer: NodeJS.Timeout | null = null;
  private pongTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private isDestroyed = false;
  private lastHeartbeat: Date | null = null;
  private streams: string[] = [];
  private handler: KlineHandler | null = null;

  subscribe(
    symbols: SupportedSymbol[],
    timeframes: Timeframe[],
    handler: KlineHandler,
  ): void {
    this.streams = symbols.flatMap((s) =>
      timeframes.map((tf) => `${s.toLowerCase()}@kline_${tf}`),
    );
    this.handler = handler;
    this.connect();
  }

  private connect(): void {
    if (this.isDestroyed || this.streams.length === 0) return;

    const url = `${TESTNET_WS_BASE}?streams=${this.streams.join('/')}`;
    this.ws = new WebSocket(url);

    this.ws.on('open', () => {
      this.reconnectAttempts = 0;
      this.lastHeartbeat = new Date();
      this.emit('connected');
      this.startPing();
    });

    this.ws.on('message', (data: WebSocket.RawData) => {
      this.lastHeartbeat = new Date();
      try {
        const parsed = JSON.parse(data.toString()) as { data: BinanceKlinePayload };
        if (parsed.data?.e === 'kline' && parsed.data.k.x) {
          const candle = this.parseCandle(parsed.data);
          void this.handler?.(candle);
        }
      } catch {
        // malformed message — ignore
      }
    });

    this.ws.on('pong', () => {
      if (this.pongTimer) clearTimeout(this.pongTimer);
      this.lastHeartbeat = new Date();
    });

    this.ws.on('close', (code) => {
      this.stopPing();
      this.emit('disconnected', code);
      if (!this.isDestroyed) {
        this.scheduleReconnect();
      }
    });

    this.ws.on('error', (err) => {
      this.emit('error', err);
    });
  }

  private parseCandle(payload: BinanceKlinePayload): Candle {
    const k = payload.k;
    return {
      symbol: k.s,
      timeframe: k.i as Timeframe,
      openTime: new Date(k.t),
      closeTime: new Date(k.T),
      open: parseFloat(k.o),
      high: parseFloat(k.h),
      low: parseFloat(k.l),
      close: parseFloat(k.c),
      volume: parseFloat(k.v),
      isClosed: k.x,
    };
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState !== WebSocket.OPEN) return;
      this.ws.ping();
      this.pongTimer = setTimeout(() => {
        this.emit('error', new Error('Pong timeout — forcing reconnect'));
        this.ws?.terminate();
      }, PONG_TIMEOUT_MS);
    }, PING_INTERVAL_MS);
  }

  private stopPing(): void {
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    if (this.pongTimer) { clearTimeout(this.pongTimer); this.pongTimer = null; }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.emit('maxReconnectAttemptsReached');
      return;
    }
    const delay = Math.min(
      INITIAL_RECONNECT_DELAY_MS * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY_MS,
    );
    this.reconnectAttempts++;
    this.emit('reconnecting', { attempt: this.reconnectAttempts, delayMs: delay });
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  get lastHeartbeatAt(): Date | null {
    return this.lastHeartbeat;
  }

  get subscribedStreams(): string[] {
    return [...this.streams];
  }

  destroy(): void {
    this.isDestroyed = true;
    this.stopPing();
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); }
    this.ws?.terminate();
    this.ws = null;
  }
}
