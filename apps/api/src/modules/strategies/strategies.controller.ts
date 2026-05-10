import { Controller, Get, Post, Patch, Delete, Body, Param, Request, UseGuards, NotFoundException, HttpCode } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { StrategiesService } from './strategies.service';
import { SignalsService } from '../signals/signals.service';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';

interface AuthRequest extends FastifyRequest {
  user: { userId: string; email: string };
}

const CreateStrategySchema = z.object({
  name: z.string().min(1).max(60),
  type: z.string().min(1).max(40),
  symbol: z.string().min(1).max(20),
  timeframe: z.string().min(1).max(10),
  params: z.record(z.unknown()).optional(),
  isPaper: z.boolean().optional(),
});

const UpdateStrategySchema = z.object({
  name: z.string().min(1).max(60).optional(),
  type: z.string().min(1).max(40).optional(),
  symbol: z.string().min(1).max(20).optional(),
  timeframe: z.string().min(1).max(10).optional(),
  params: z.record(z.unknown()).optional(),
});

@UseGuards(JwtAuthGuard)
@Controller('strategies')
export class StrategiesController {
  constructor(
    private readonly strategiesService: StrategiesService,
    private readonly signalsService: SignalsService,
  ) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.strategiesService.findByUser(req.user.userId);
  }

  @Post()
  create(@Request() req: AuthRequest, @Body() body: unknown) {
    const dto = CreateStrategySchema.parse(body);
    const createDto: Parameters<typeof this.strategiesService.create>[0] = {
      userId: req.user.userId,
      name: dto.name,
      type: dto.type,
      symbol: dto.symbol,
      timeframe: dto.timeframe,
    };
    if (dto.params) createDto.params = dto.params;
    if (dto.isPaper !== undefined) createDto.isPaper = dto.isPaper;
    return this.strategiesService.create(createDto);
  }

  @Patch(':id/toggle')
  toggle(@Request() req: AuthRequest, @Param('id') id: string) {
    return this.strategiesService.toggle(id, req.user.userId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const strategy = await this.strategiesService.findById(id);
    if (!strategy) throw new NotFoundException();
    return strategy;
  }

  @Patch(':id')
  update(@Request() req: AuthRequest, @Param('id') id: string, @Body() body: unknown) {
    const dto = UpdateStrategySchema.parse(body);
    const updateDto: Parameters<typeof this.strategiesService.update>[2] = {};
    if (dto.name) updateDto.name = dto.name;
    if (dto.type) updateDto.type = dto.type;
    if (dto.symbol) updateDto.symbol = dto.symbol;
    if (dto.timeframe) updateDto.timeframe = dto.timeframe;
    if (dto.params) updateDto.params = dto.params;
    return this.strategiesService.update(id, req.user.userId, updateDto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Request() req: AuthRequest, @Param('id') id: string) {
    return this.strategiesService.remove(id, req.user.userId);
  }

  @Get(':id/signals')
  getSignals(@Param('id') id: string) {
    return this.signalsService.findByStrategy(id);
  }
}
