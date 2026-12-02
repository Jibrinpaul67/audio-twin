import { Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'crypto';
import { DbService } from '../db/db.service';
import { hashToken } from './auth.guard';

/**
 * Anonymous sessions: no passwords, no emails. The browser keeps the token
 * (localStorage) so the same person can edit or delete their entry later.
 */
@Controller('session')
export class SessionController {
  constructor(private readonly db: DbService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create() {
    const token = randomBytes(32).toString('base64url');
    await this.db.query('insert into users (token_hash) values ($1)', [hashToken(token)]);
    return { token };
  }
}
