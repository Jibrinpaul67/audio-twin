import 'server-only';
import { SERVER_API_URL } from './config';
import type { ShareCard } from './api';

/** Server-side fetch of a share card, cached for 60 s (ISR). Returns null when missing. */
export async function fetchShare(code: string): Promise<ShareCard | null> {
  if (!/^[a-z0-9]{6,12}$/i.test(code)) return null;
  try {
    const res = await fetch(`${SERVER_API_URL}/share/${encodeURIComponent(code.toLowerCase())}`, {
      next: { revalidate: 60 },
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as ShareCard;
  } catch {
    return null;
  }
}
