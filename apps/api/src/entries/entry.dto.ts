import { Transform, Type } from 'class-transformer';
import { Equals, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value === null ? undefined : value;

/** Accepts "@name", "name" or a pasted open.spotify.com/user/<id> link. */
export const cleanUsername = (v: unknown) => {
  if (typeof v !== 'string') return v;
  let s = v.trim();
  const m = s.match(/spotify\.com\/user\/([^?#/\s]+)/i);
  if (m) {
    try { s = decodeURIComponent(m[1]); } catch { s = m[1]; }
  }
  return s.replace(/^@+/, '').trim() || undefined;
};

export class EntryDto {
  // ---- You
  @Transform(({ value }: { value: unknown }) => cleanUsername(value)) @IsString() @Length(1, 64)
  me_username: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(120)
  me_age: number;

  @Transform(trim) @IsString() @Length(1, 80)
  me_location: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  me_song_title?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  me_song_artist?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  me_top_artist?: string;

  // ---- Your twin, as your Wrapped card showed them
  @Transform(({ value }: { value: unknown }) => cleanUsername(value)) @IsString() @Length(1, 64)
  t_username: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(120)
  t_age: number;

  @Transform(trim) @IsString() @Length(1, 80)
  t_location: string;

  @Transform(trim) @IsString() @Length(1, 120)
  t_song_title: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  t_song_artist?: string;

  // ---- The song you both played
  @Transform(trim) @IsString() @Length(1, 120)
  both_song_title: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  both_song_artist?: string;

  // ---- Extras
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  message?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  contact?: string;

  @Equals(true, { message: 'Consent is required' })
  consent: boolean;
}

export const ENTRY_FIELDS = [
  'me_username', 'me_age', 'me_location', 'me_song_title', 'me_song_artist', 'me_top_artist',
  't_username', 't_age', 't_location', 't_song_title', 't_song_artist',
  'both_song_title', 'both_song_artist', 'message', 'contact',
] as const;
