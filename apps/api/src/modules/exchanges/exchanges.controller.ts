import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { z } from 'zod';
import type { FastifyRequest } from 'fastify';
import type { User } from '@skyroad/db';
import { ExchangesService } from './exchanges.service';

const CreateConnectionSchema = z.object({
  exchange: z.enum(['binance', 'binance_testnet', 'bybit', 'bybit_testnet']),
  apiKey: z.string().min(10),
  apiSecret: z.string().min(10),
  isPaper: z.boolean().default(true),
  label: z.string().max(100).optional(),
});

@Controller('exchanges')
@UseGuards(AuthGuard('jwt'))
export class ExchangesController {
  constructor(private readonly exchangesService: ExchangesService) {}

  @Post()
  create(@Req() req: FastifyRequest & { user: User }, @Body() body: unknown) {
    const parsed = CreateConnectionSchema.parse(body);
    const dto: Parameters<ExchangesService['create']>[1] = {
      exchange: parsed.exchange,
      apiKey: parsed.apiKey,
      apiSecret: parsed.apiSecret,
      isPaper: parsed.isPaper,
    };
    if (parsed.label) dto.label = parsed.label;
    return this.exchangesService.create(req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: FastifyRequest & { user: User }) {
    return this.exchangesService.findAll(req.user.id);
  }

  @Patch(':id/toggle')
  @HttpCode(HttpStatus.OK)
  toggle(@Req() req: FastifyRequest & { user: User }, @Param('id') id: string) {
    return this.exchangesService.toggle(req.user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() req: FastifyRequest & { user: User }, @Param('id') id: string) {
    return this.exchangesService.remove(req.user.id, id);
  }
}
