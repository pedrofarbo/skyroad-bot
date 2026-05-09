import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { ExchangeConnection } from '@skyroad/db';
import type { ExchangeName } from '@skyroad/db';
import { EncryptionService } from '../../common/crypto/encryption.service';

export interface CreateConnectionDto {
  exchange: ExchangeName;
  apiKey: string;
  apiSecret: string;
  isPaper: boolean;
  label?: string;
}

export type SafeConnection = Omit<ExchangeConnection, 'apiKeyEncrypted' | 'apiSecretEncrypted' | 'user'>;

@Injectable()
export class ExchangesService {
  constructor(
    @InjectRepository(ExchangeConnection)
    private readonly repo: Repository<ExchangeConnection>,
    private readonly encryption: EncryptionService,
  ) {}

  async create(userId: string, dto: CreateConnectionDto): Promise<SafeConnection> {
    const conn = this.repo.create({
      userId,
      exchange: dto.exchange,
      apiKeyEncrypted: this.encryption.encrypt(dto.apiKey),
      apiSecretEncrypted: this.encryption.encrypt(dto.apiSecret),
      isPaper: dto.isPaper,
    });
    if (dto.label) conn.label = dto.label;
    const saved = await this.repo.save(conn);
    return this.toSafe(saved);
  }

  async findAll(userId: string): Promise<SafeConnection[]> {
    const conns = await this.repo.find({ where: { userId } });
    return conns.map((c) => this.toSafe(c));
  }

  async findOne(userId: string, id: string): Promise<ExchangeConnection> {
    const conn = await this.repo.findOne({ where: { id, userId } });
    if (!conn) throw new NotFoundException('Exchange connection not found');
    return conn;
  }

  async toggle(userId: string, id: string): Promise<{ isActive: boolean }> {
    const conn = await this.findOne(userId, id);
    conn.isActive = !conn.isActive;
    await this.repo.save(conn);
    return { isActive: conn.isActive };
  }

  async remove(userId: string, id: string): Promise<void> {
    const conn = await this.findOne(userId, id);
    await this.repo.remove(conn);
  }

  async getDecryptedCredentials(
    userId: string,
    id: string,
  ): Promise<{ apiKey: string; apiSecret: string }> {
    const conn = await this.findOne(userId, id);
    return {
      apiKey: this.encryption.decrypt(conn.apiKeyEncrypted),
      apiSecret: this.encryption.decrypt(conn.apiSecretEncrypted),
    };
  }

  private toSafe(conn: ExchangeConnection): SafeConnection {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { apiKeyEncrypted: _ak, apiSecretEncrypted: _as, user: _u, ...safe } = conn;
    return safe;
  }
}
