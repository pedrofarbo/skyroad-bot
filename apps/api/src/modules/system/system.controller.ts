import { Controller, Post, Get, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SystemService } from './system.service';

@Controller('system')
@UseGuards(AuthGuard('jwt'))
export class SystemController {
  constructor(private readonly systemService: SystemService) {}

  @Get('status')
  status() {
    return this.systemService.getStatus();
  }

  @Post('halt')
  @HttpCode(HttpStatus.OK)
  async halt() {
    await this.systemService.halt();
    return { message: 'System halted' };
  }

  @Post('resume')
  @HttpCode(HttpStatus.OK)
  async resume() {
    await this.systemService.resume();
    return { message: 'System resumed' };
  }
}
