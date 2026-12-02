import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { DbService } from '../db/db.service';
import { ENTRY_FIELDS, EntryDto } from './entry.dto';

export const YEAR = Number(process.env.WRAPPED_YEAR) || 2026;
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes (l/1, o/0, i)
const newCode = () => Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const COLS = [...ENTRY_FIELDS, 'share_code', 'wrapped_year', 'created_at', 'updated_at'].join(', ');

/** Tiny per-instance cache for hot, public, slightly-stale-is-fine reads. */
class TtlCache<T> {
  private value?: T;
  private at = 0;
  private inflight?: Promise<T>;
  constructor(private readonly ttlMs: number) {}
  async get(load: () => Promise<T>): Promise<T> {
    if (this.value !== undefined && Date.now() - this.at < this.ttlMs) return this.value;
    this.inflight ??= load()
      .then((v) => { this.value = v; this.at = Date.now(); return v; })
      .finally(() => { this.inflight = undefined; });
    return this.inflight;
  }
}

@Injectable()
export class EntriesService {
  private readonly feedCache = new TtlCache<unknown[]>(15_000);
  private readonly countCache = new TtlCache<number>(30_000);

  constructor(private readonly db: DbService) {}

  async getMine(userId: string) {
    const { rows } = await this.db.query(`select ${COLS} from twin_entries where user_id = $1 and wrapped_year = $2`, [userId, YEAR]);
    return rows[0] ?? null;
  }

  async upsert(userId: string, dto: EntryDto) {
    if (dto.me_username.toLowerCase() === dto.t_username.toLowerCase()) {
      throw new BadRequestException("Your twin's username can't be your own");
    }
    const values = ENTRY_FIELDS.map((f) => (dto as any)[f] ?? null);
    const sql = `
      insert into twin_entries (user_id, wrapped_year, share_code, ${ENTRY_FIELDS.join(', ')})
      values ($1, $2, $3, ${ENTRY_FIELDS.map((_, i) => `$${i + 4}`).join(', ')})
      on conflict (user_id, wrapped_year) do update set
        ${ENTRY_FIELDS.map((f) => `${f} = excluded.${f}`).join(', ')}, updated_at = now()
      returning ${COLS}`;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const { rows } = await this.db.query(sql, [userId, YEAR, newCode(), ...values]);
        return rows[0];
      } catch (e: any) {
        // Share-code collision (1 in ~850 billion): pick another and retry.
        if (e?.code === '23505' && String(e?.constraint).includes('share_code')) continue;
        if (e?.code === '23514') throw new BadRequestException('Some fields are out of range');
        throw e;
      }
    }
    throw new Error('Could not allocate a share code');
  }

  async remove(userId: string) {
    await this.db.query('delete from twin_entries where user_id = $1 and wrapped_year = $2', [userId, YEAR]);
  }

  async matches(userId: string) {
    const { rows } = await this.db.query('select * from find_twins($1, $2, 12)', [userId, YEAR]);
    return rows.map((d: any) => ({
      username: d.twin_username, age: d.twin_age, location: d.twin_location,
      song_title: d.twin_song_title, song_artist: d.twin_song_artist, top_artist: d.twin_top_artist,
      both_title: d.twin_both_title, both_artist: d.twin_both_artist,
      message: d.twin_message, contact: d.twin_contact,
      score: d.score, mutual: d.mutual, reasons: d.reasons ?? [],
    }));
  }

  /** Public card behind a share link. Never includes the contact field. */
  async share(code: string) {
    if (!/^[a-z0-9]{6,12}$/.test(code)) throw new NotFoundException();
    const { rows } = await this.db.query(
      `select me_username, me_age, me_location, me_top_artist, me_song_title, me_song_artist,
              t_location, t_age, both_song_title, both_song_artist, message, wrapped_year, share_code
         from twin_entries where share_code = $1`,
      [code],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0];
  }

  feed() {
    return this.feedCache.get(async () => {
      const { rows } = await this.db.query(
        `select me_location as "from", t_location as "to", me_age as age, both_song_title as song
           from twin_entries where wrapped_year = $1 order by created_at desc limit 16`,
        [YEAR],
      );
      return rows;
    });
  }

  count() {
    return this.countCache.get(async () => {
      const { rows } = await this.db.query(
        `select case when c.reltuples > 20000 then c.reltuples::bigint
                     else (select count(*) from twin_entries where wrapped_year = $1) end as n
           from pg_class c where c.oid = 'twin_entries'::regclass`,
        [YEAR],
      );
      return Number(rows[0]?.n ?? 0);
    });
  }
}
