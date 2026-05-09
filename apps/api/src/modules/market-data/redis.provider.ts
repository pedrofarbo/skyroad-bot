import { Inject } from '@nestjs/common';
import type { Redis } from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

export const InjectRedis = () => Inject(REDIS_CLIENT);

import { ConfigService } from '@nestjs/config';
import { Redis as RedisClient } from 'ioredis';

export const redisProvider = {
  provide: REDIS_CLIENT,
  useFactory: (config: ConfigService): Redis => {
    const client = new RedisClient(config.getOrThrow<string>('app.redisUrl'));
    client.on('error', (err: Error) => {
      console.error('[Redis] Connection error:', err.message);
    });
    return client;
  },
  inject: [ConfigService],
};
