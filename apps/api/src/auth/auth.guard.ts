import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'crypto';
import { DbService } from '../db/db.service';

export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

/** Resolves "Authorization: Bearer <token>" to req.userId. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly db: DbService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(req.headers['authorization'] || '');
    if (!m) throw new UnauthorizedException('Missing session');
    const { rows } = await this.db.query<{ id: string }>('select id from users where token_hash = $1', [hashToken(m[1])]);
    if (!rows[0]) throw new UnauthorizedException('Unknown session');
    req.userId = rows[0].id;
    return true;
  }
}
