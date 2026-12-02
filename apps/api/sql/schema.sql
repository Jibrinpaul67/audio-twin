-- Audio Twin — PostgreSQL schema. Applied automatically on API start (idempotent).

create extension if not exists pgcrypto;

create or replace function norm_key(t text)
returns text language sql immutable parallel safe as $$
  select nullif(regexp_replace(lower(coalesce(t, '')), '[^[:alnum:]]+', '', 'g'), '')
$$;

-- Anonymous device sessions: the browser keeps the raw token, we keep only its hash.
create table if not exists users (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists twin_entries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references users (id) on delete cascade,
  wrapped_year     smallint not null check (wrapped_year between 2015 and 2100),
  share_code       text not null unique,

  me_username      text not null check (char_length(me_username) between 1 and 64),
  me_age           smallint not null check (me_age between 1 and 120),
  me_location      text not null check (char_length(me_location) between 1 and 80),
  me_song_title    text check (char_length(me_song_title) <= 120),
  me_song_artist   text check (char_length(me_song_artist) <= 120),
  me_top_artist    text check (char_length(me_top_artist) <= 80),

  t_username       text not null check (char_length(t_username) between 1 and 64),
  t_age            smallint not null check (t_age between 1 and 120),
  t_location       text not null check (char_length(t_location) between 1 and 80),
  t_song_title     text not null check (char_length(t_song_title) between 1 and 120),
  t_song_artist    text check (char_length(t_song_artist) <= 120),

  both_song_title  text not null check (char_length(both_song_title) between 1 and 120),
  both_song_artist text check (char_length(both_song_artist) <= 120),

  message          text check (char_length(message) <= 200),
  contact          text check (char_length(contact) <= 80),

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  me_u_key    text generated always as (norm_key(me_username)) stored,
  me_loc_key  text generated always as (norm_key(split_part(me_location, ',', 1))) stored,
  me_song_key text generated always as (norm_key(me_song_title)) stored,
  t_u_key     text generated always as (norm_key(t_username)) stored,
  t_loc_key   text generated always as (norm_key(split_part(t_location, ',', 1))) stored,
  t_song_key  text generated always as (norm_key(t_song_title)) stored,
  both_key    text generated always as (norm_key(both_song_title)) stored,
  both_a_key  text generated always as (norm_key(both_song_artist)) stored,

  unique (user_id, wrapped_year)
);

create index if not exists te_me_u    on twin_entries (wrapped_year, me_u_key);
create index if not exists te_t_u     on twin_entries (wrapped_year, t_u_key);
create index if not exists te_both    on twin_entries (wrapped_year, both_key);
create index if not exists te_loc_age on twin_entries (wrapped_year, me_loc_key, me_age);
create index if not exists te_song    on twin_entries (wrapped_year, me_song_key);
create index if not exists te_recent  on twin_entries (wrapped_year, created_at desc);

-- Candidates from five capped, indexed probes, then scored in both directions.
-- Points: named 45, named_you 35, both_song 20, both_artist 5, their_song/your_song 8, loc/age 6.
create or replace function find_twins(p_user uuid, p_year int, p_limit int default 12)
returns table (
  twin_username text, twin_age smallint, twin_location text,
  twin_song_title text, twin_song_artist text, twin_top_artist text,
  twin_both_title text, twin_both_artist text,
  twin_message text, twin_contact text,
  score int, mutual boolean, reasons text[]
)
language sql stable as $$
  with me as (
    select * from twin_entries where user_id = p_user and wrapped_year = p_year
  ),
  cand as (
    (select e.id from twin_entries e, me where e.wrapped_year = me.wrapped_year and e.me_u_key = me.t_u_key limit 50)
    union
    (select e.id from twin_entries e, me where e.wrapped_year = me.wrapped_year and e.t_u_key = me.me_u_key limit 200)
    union
    (select e.id from twin_entries e, me where e.wrapped_year = me.wrapped_year and e.both_key = me.both_key limit 300)
    union
    (select e.id from twin_entries e, me where e.wrapped_year = me.wrapped_year and e.me_loc_key = me.t_loc_key and e.me_age = me.t_age limit 300)
    union
    (select e.id from twin_entries e, me where e.wrapped_year = me.wrapped_year and e.me_song_key = me.t_song_key limit 300)
  ),
  scored as (
    select e.*, r.reasons, (e.me_u_key = me.t_u_key and e.t_u_key = me.me_u_key) as is_mutual
    from cand
    join twin_entries e on e.id = cand.id
    cross join me
    cross join lateral (
      select array_remove(array[
        case when e.me_u_key    = me.t_u_key    then 'named'       end,
        case when e.t_u_key     = me.me_u_key   then 'named_you'   end,
        case when e.both_key    = me.both_key   then 'both_song'   end,
        case when e.both_key    = me.both_key and e.both_a_key = me.both_a_key then 'both_artist' end,
        case when e.me_loc_key  = me.t_loc_key  then 'their_loc'   end,
        case when me.me_loc_key = e.t_loc_key   then 'your_loc'    end,
        case when e.me_age      = me.t_age      then 'their_age'   end,
        case when me.me_age     = e.t_age       then 'your_age'    end,
        case when e.me_song_key = me.t_song_key then 'their_song'  end,
        case when me.me_song_key = e.t_song_key then 'your_song'   end
      ], null) as reasons
    ) r
    where e.user_id <> me.user_id
  ),
  pts as (
    select s.*, (
      select coalesce(sum(case x
        when 'named' then 45 when 'named_you' then 35 when 'both_song' then 20
        when 'both_artist' then 5 when 'their_song' then 8 when 'your_song' then 8
        else 6 end), 0)::int
      from unnest(s.reasons) x) as raw
    from scored s
  )
  select me_username, me_age, me_location, me_song_title, me_song_artist, me_top_artist,
         both_song_title, both_song_artist, message,
         case when is_mutual then contact end,
         least(raw, 100), is_mutual, reasons
  from pts
  where raw >= 20
  order by raw desc, updated_at desc
  limit least(greatest(p_limit, 1), 50)
$$;
