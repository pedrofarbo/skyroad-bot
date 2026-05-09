import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { compare } from 'bcrypt';
import { sign } from 'jsonwebtoken';
import { AuditLog, type User } from '@skyroad/db';
import { UsersService } from '../users/users.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const valid = await compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  async login(user: User, ipAddress?: string): Promise<TokenPair> {
    await this.usersService.updateLastLogin(user.id);
    const auditEntry = this.auditRepo.create({ userId: user.id, action: 'LOGIN' });
    if (ipAddress) auditEntry.ipAddress = ipAddress;
    await this.auditRepo.save(auditEntry);
    return this.issueTokens(user);
  }

  async register(email: string, password: string): Promise<TokenPair> {
    const user = await this.usersService.create(email, password);
    return this.issueTokens(user);
  }

  private issueTokens(user: User): TokenPair {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = sign(
      payload,
      this.config.getOrThrow<string>('app.jwtRefreshSecret'),
      { expiresIn: this.config.get('app.jwtRefreshExpiresIn') ?? '7d' },
    );
    return { accessToken, refreshToken };
  }
}
