import { Controller, Get, Header, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { EntriesService, YEAR } from '../entries/entries.service';

/** No session needed. Responses are cacheable by a CDN in front of the API. */
@Controller()
@SkipThrottle() // cheap, cached, and share pages are rendered server-side from one IP
export class PublicController {
  constructor(private readonly entries: EntriesService) {}

  @Get('health')
  health() {
    return { ok: true };
  }

  @Get('stats')
  @Header('Cache-Control', 'public, max-age=30')
  async stats() {
    return { year: YEAR, count: await this.entries.count() };
  }

  @Get('feed')
  @Header('Cache-Control', 'public, max-age=15')
  async feed() {
    return { items: await this.entries.feed() };
  }

  @Get('share/:code')
  @Header('Cache-Control', 'public, max-age=60')
  share(@Param('code') code: string) {
    return this.entries.share(code.toLowerCase());
  }
}
