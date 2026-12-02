import { API_URL } from './config';

export const FIELDS = [
  'me_username', 'me_age', 'me_location', 'me_song_title', 'me_song_artist', 'me_top_artist',
  't_location', 't_age', 't_username', 't_song_title', 't_song_artist',
  'both_song_title', 'both_song_artist', 'message', 'contact',
] as const;
export type Field = (typeof FIELDS)[number];

export type Entry = Record<Field, string | number | null> & {
  share_code: string;
  wrapped_year: number;
  created_at: string;
  updated_at: string;
};

export type Match = {
  username: string; age: number; location: string;
  song_title: string | null; song_artist: string | null; top_artist: string | null;
  both_title: string; both_artist: string | null;
  message: string | null; contact: string | null;
  score: number; mutual: boolean; reasons: string[];
};

export type ShareCard = {
  me_username: string; me_age: number; me_location: string; me_top_artist: string | null;
  me_song_title: string | null; me_song_artist: string | null;
  t_location: string; t_age: number;
  both_song_title: string; both_song_artist: string | null;
  message: string | null; wrapped_year: number; share_code: string;
};

export type FeedItem = { from: string; to: string; age: number; song: string };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const TOKEN_KEY = 'audiotwin:token';
const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
const setToken = (t: string | null) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } };

async function call<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body) headers['Content-Type'] = 'application/json';
  if (init.auth) { const t = getToken(); if (t) headers.Authorization = `Bearer ${t}`; }
  let res: Response;
  try {
    res = await fetch(API_URL + path, { ...init, headers, cache: 'no-store' });
  } catch {
    throw new ApiError(0, "Can't reach the server right now. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (data as any)?.message;
    throw new ApiError(res.status, Array.isArray(m) ? m[0] : m || `Request failed (${res.status})`);
  }
  return data as T;
}

async function newSession() {
  const { token } = await call<{ token: string }>('/session', { method: 'POST' });
  setToken(token);
}

export async function getMine(): Promise<Entry | null> {
  if (!getToken()) return null;
  try {
    return (await call<{ entry: Entry | null }>('/entries/me', { auth: true })).entry;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { setToken(null); return null; }
    throw e;
  }
}

export async function saveEntry(body: Record<string, unknown>): Promise<Entry> {
  if (!getToken()) await newSession();
  const put = () => call<{ entry: Entry }>('/entries/me', { method: 'PUT', auth: true, body: JSON.stringify(body) });
  try {
    return (await put()).entry;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { await newSession(); return (await put()).entry; }
    throw e;
  }
}

export const deleteEntry = () => call<void>('/entries/me', { method: 'DELETE', auth: true });
export const getMatches = async () => (await call<{ matches: Match[] }>('/matches', { auth: true })).matches;
export const getFeed = async () => (await call<{ items: FeedItem[] }>('/feed')).items;
export const getStats = () => call<{ year: number; count: number }>('/stats');
export const getShare = (code: string) => call<ShareCard>(`/share/${encodeURIComponent(code)}`);

export const cleanUsername = (v: string) => {
  let s = v.trim();
  const m = s.match(/spotify\.com\/user\/([^?#/\s]+)/i);
  if (m) { try { s = decodeURIComponent(m[1]); } catch { s = m[1]; } }
  return s.replace(/^@+/, '').trim();
};

export const profileUrl = (u: string) => 'https://open.spotify.com/user/' + encodeURIComponent(u);
