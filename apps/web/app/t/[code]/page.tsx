import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CopyLink from '@/components/CopyLink';
import { profileUrl } from '@/lib/api';
import { fetchShare } from '@/lib/server';

type Props = { params: Promise<{ code: string }> };

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const c = await fetchShare(code);
  if (!c) return { title: 'Audio Twin' };
  const title = `@${c.me_username} is looking for their audio twin`;
  const description = `Their Wrapped twin is close to ${c.t_location}, Spotify age ${c.t_age}, and they both played “${c.both_song_title}”. Is it you?`;
  return {
    title,
    description,
    alternates: { canonical: `/t/${c.share_code}` },
    openGraph: { title, description, url: `/t/${c.share_code}`, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function SharePage({ params }: Props) {
  const { code } = await params;
  const c = await fetchShare(code);
  if (!c) notFound();

  return (
    <main className="band sharepage">
      <article className="reveal">
        <div className="kick">Wrapped {c.wrapped_year} · audio twin search</div>
        <h2>@{c.me_username} is looking for their audio twin</h2>
        <div className="meta">
          In {c.me_location} · Spotify age {c.me_age}
          {c.me_top_artist ? ` · Top artist ${c.me_top_artist}` : ''}
        </div>

        <div className="facts">
          <div className="fact"><small>Their card said</small><b>Your audio twin is close to {c.t_location}</b></div>
          <div className="fact"><small>Twin&rsquo;s Spotify age</small><b>{c.t_age}</b></div>
          <div className="fact">
            <small>The song they both played</small>
            <b>{c.both_song_title}</b>{c.both_song_artist && <small>{c.both_song_artist}</small>}
          </div>
          {c.me_song_title && (
            <div className="fact">
              <small>A song from their library</small>
              <b>{c.me_song_title}</b>{c.me_song_artist && <small>{c.me_song_artist}</small>}
            </div>
          )}
        </div>

        {c.message && <p className="quote">&ldquo;{c.message}&rdquo;</p>}

        <p className="quote">
          Are you near {c.t_location}, Spotify age {c.t_age}, and did your Wrapped twin card show @{c.me_username}? You might be the one.
        </p>

        <div className="acts">
          <Link className="btn" href={`/?twin=${c.share_code}`}>That&rsquo;s me. Match with @{c.me_username}</Link>
          <Link className="ghost" href="/">Find my own twin</Link>
          <a className="ghost" href={profileUrl(c.me_username)} target="_blank" rel="noopener noreferrer">Their Spotify profile</a>
          <CopyLink />
        </div>
      </article>
    </main>
  );
}
