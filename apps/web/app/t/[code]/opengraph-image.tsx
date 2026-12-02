import { ImageResponse } from 'next/og';
import { fetchShare } from '@/lib/server';

export const alt = 'Audio Twin search card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 300;

/** The Wrapped-style picture shown when a share link is pasted into WhatsApp, X, iMessage, etc. */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = await fetchShare(code);
  const chip = (text: string, bg: string) => (
    <div style={{ display: 'flex', background: bg, color: '#150d26', borderRadius: 999, padding: '14px 28px', fontSize: 30, fontWeight: 700 }}>{text}</div>
  );
  const song = c ? (c.both_song_title.length > 26 ? c.both_song_title.slice(0, 25) + '…' : c.both_song_title) : '';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: 64, color: '#fff', background: 'linear-gradient(135deg, #ff6fb5 0%, #6a3cff 55%, #2b158a 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 32, fontWeight: 700 }}>
          <div style={{ display: 'flex', width: 44, height: 44, borderRadius: 999, background: '#d4fb4a' }} />
          <div style={{ display: 'flex' }}>{`Audio Twin · Wrapped ${c?.wrapped_year ?? ''}`}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 84, fontWeight: 800, lineHeight: 1.05 }}>
            {c ? `@${c.me_username.slice(0, 22)}` : 'Find your audio twin'}
          </div>
          <div style={{ display: 'flex', fontSize: 44, marginTop: 14, opacity: 0.92 }}>
            {c ? 'is looking for their audio twin. Is it you?' : 'Match with the person behind your Wrapped twin card.'}
          </div>
        </div>
        {c ? (
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {chip(`Close to ${c.t_location.slice(0, 24)}`, '#d4fb4a')}
            {chip(`Age ${c.t_age}`, '#ffffff')}
            {chip(`“${song}”`, '#ff8a3d')}
          </div>
        ) : (
          <div style={{ display: 'flex' }} />
        )}
      </div>
    ),
    size,
  );
}
