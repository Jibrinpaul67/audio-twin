import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DbService } from './db/db.service';
import { AuthGuard } from './auth/auth.guard';
import { SessionController } from './auth/session.controller';
import { EntriesController } from './entries/entries.controller';
import { EntriesService } from './entries/entries.service';
import { PublicController } from './public/public.controller';

@Module({
  imports: [
    // Per-IP limit across the API; stricter limits are set per route with @Throttle.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
  ],
  controllers: [SessionController, EntriesController, PublicController],
  providers: [DbService, AuthGuard, EntriesService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
