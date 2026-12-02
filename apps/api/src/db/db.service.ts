import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { Pool, QueryResultRow } from 'pg';

const MIGRATION_LOCK = 727274;

@Injectable()
export class DbService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Db');

  readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX) || 10,
    idleTimeoutMillis: 30_000,
    statement_timeout: 5_000,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });

  async onModuleInit() {
    const file = [join(__dirname, '..', '..', 'sql', 'schema.sql'), join(process.cwd(), 'sql', 'schema.sql')].find(existsSync);
    if (!file) throw new Error('sql/schema.sql not found');
    const client = await this.pool.connect();
    try {
      // Several instances may boot at once: only one applies the schema at a time.
      await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
      await client.query(readFileSync(file, 'utf8'));
      this.log.log('Schema is up to date');
    } finally {
      await client.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK]).catch(() => undefined);
      client.release();
    }
  }

  query<T extends QueryResultRow = any>(text: string, params?: unknown[]) {
    return this.pool.query<T>(text, params as any[]);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
