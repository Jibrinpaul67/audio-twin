import { Body, Controller, Delete, Get, HttpCode, Put, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/auth.guard';
import { EntryDto } from './entry.dto';
import { EntriesService } from './entries.service';

@Controller()
@UseGuards(AuthGuard)
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Get('entries/me')
  async mine(@Req() req: any) {
    return { entry: await this.entries.getMine(req.userId) };
  }

  @Put('entries/me')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async save(@Req() req: any, @Body() dto: EntryDto) {
    return { entry: await this.entries.upsert(req.userId, dto) };
  }

  @Delete('entries/me')
  @HttpCode(204)
  async remove(@Req() req: any) {
    await this.entries.remove(req.userId);
  }

  @Get('matches')
  async matches(@Req() req: any) {
    return { matches: await this.entries.matches(req.userId) };
  }
}
