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
import { REDIS_KEYS, SUPPORTED_SYMBOLS } from '@skyroad/core';
import { InjectRedis } from '../modules/market-data/redis.provider';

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

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly jwtService: JwtService,
  ) {}

  afterInit(): void {
    this.logger.log('WebSocket gateway on port 3002');
  }

  async onModuleInit(): Promise<void> {
    this.subscriber = this.redis.duplicate();

    const channels = SUPPORTED_SYMBOLS.flatMap((s) =>
      (['1m', '15m'] as const).map((tf) => REDIS_KEYS.candlesChannel(s, tf)),
    );

    await this.subscriber.subscribe(...channels);

    this.subscriber.on('message', (_channel: string, message: string) => {
      try {
        const candle = JSON.parse(message) as Candle;
        this.server.emit('candle', candle);
      } catch {
        // ignore malformed messages
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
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
      client.data = { userId: payload.sub };
      this.logger.debug({ userId: payload.sub }, 'WS client connected');
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug({ userId: (client.data as { userId?: string }).userId }, 'WS client disconnected');
  }

  broadcastSignal(signal: unknown): void {
    this.server.emit('signal', signal);
  }

  broadcastSystemStatus(halted: boolean): void {
    this.server.emit('system', { halted });
  }
}
