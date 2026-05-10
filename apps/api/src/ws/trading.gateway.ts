import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Server, Socket } from 'socket.io';
import type { Redis } from 'ioredis';
import type { Candle } from '@skyroad/core';
import { REDIS_KEYS, SUPPORTED_SYMBOLS, SUPPORTED_TIMEFRAMES } from '@skyroad/core';
import { InjectRedis } from '../common/redis/redis.provider';
import { PositionsService } from '../modules/positions/positions.service';
import type { Position } from '@skyroad/db';

@Injectable()
@WebSocketGateway(3002, {
  cors: { origin: '*', credentials: true },
  namespace: '/',
})
export class TradingGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(TradingGateway.name);

  @WebSocketServer()
  server!: Server;

  private subscriber: Redis | null = null;
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  private readonly connectedUsers = new Set<string>();
  private readonly userSocketCount = new Map<string, number>();
  private readonly latestPrices = new Map<string, number>();

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly jwtService: JwtService,
    private readonly positionsService: PositionsService,
  ) {}

  afterInit(): void {
    this.logger.log('WebSocket gateway on port 3002');
  }

  async onModuleInit(): Promise<void> {
    this.subscriber = this.redis.duplicate();

    const channels = SUPPORTED_SYMBOLS.flatMap((s) =>
      SUPPORTED_TIMEFRAMES.map((tf) => REDIS_KEYS.candlesChannel(s, tf)),
    );

    await this.subscriber.subscribe(...channels);

    this.subscriber.on('message', (_channel: string, message: string) => {
      try {
        const candle = JSON.parse(message) as Candle;
        this.latestPrices.set(candle.symbol, candle.close);
        this.server.emit('candle', candle);
      } catch {
        // ignore malformed messages
      }
    });

    this.tickInterval = setInterval(() => void this.broadcastTick(), 2_000);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.tickInterval) clearInterval(this.tickInterval);
    await this.subscriber?.quit();
  }

  handleConnection(client: Socket): void {
    const token =
      (client.handshake.auth as Record<string, string | undefined>)['token'] ??
      (client.handshake.headers['authorization'] as string | undefined)?.replace('Bearer ', '');

    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verify<{ sub: string }>(token);
      const userId = payload.sub;
      client.data = { userId };
      void client.join(`user:${userId}`);
      this.connectedUsers.add(userId);
      this.userSocketCount.set(userId, (this.userSocketCount.get(userId) ?? 0) + 1);
      this.logger.debug({ userId }, 'WS client connected');
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId) return;

    const count = (this.userSocketCount.get(userId) ?? 1) - 1;
    if (count <= 0) {
      this.connectedUsers.delete(userId);
      this.userSocketCount.delete(userId);
    } else {
      this.userSocketCount.set(userId, count);
    }
    this.logger.debug({ userId }, 'WS client disconnected');
  }

  broadcastSignal(signal: unknown): void {
    this.server.emit('signal', signal);
  }

  broadcastSystemStatus(halted: boolean): void {
    this.server.emit('system', { halted });
  }

  broadcastBotTick(tick: {
    strategyId: string;
    strategyName: string;
    symbol: string;
    timeframe: string;
    price: number;
    indicators: Record<string, number> | null;
    hasSignal: boolean;
    reason: string;
    timestamp: string;
  }): void {
    this.server.emit('engine:tick', tick);
  }

  private computeUnrealizedPnl(position: Position): number {
    const currentPrice = this.latestPrices.get(position.symbol);
    if (!currentPrice || !position.avgEntryPrice || Number(position.quantity) <= 0) return 0;
    return (currentPrice - Number(position.avgEntryPrice)) * Number(position.quantity);
  }

  private async broadcastTick(): Promise<void> {
    if (this.connectedUsers.size === 0) return;

    for (const userId of this.connectedUsers) {
      try {
        const positions = await this.positionsService.findByUser(userId);
        const payload = positions.map((p) => ({
          userId: p.userId,
          symbol: p.symbol,
          quantity: Number(p.quantity),
          avgEntryPrice: p.avgEntryPrice !== undefined ? Number(p.avgEntryPrice) : undefined,
          unrealizedPnl: this.computeUnrealizedPnl(p),
          isPaper: p.isPaper,
          updatedAt: p.updatedAt,
        }));
        this.server.to(`user:${userId}`).emit('positions', payload);
      } catch {
        // transient DB error — skip this tick
      }
    }
  }
}
