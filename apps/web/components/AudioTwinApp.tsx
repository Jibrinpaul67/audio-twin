'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ApiError, Entry, FIELDS, FeedItem, Field, Match,
  cleanUsername, deleteEntry, getFeed, getMatches, getMine, getShare, profileUrl, saveEntry,
} from '@/lib/api';
import { reasonText, verdict } from '@/lib/match';
import { YEAR } from '@/lib/config';

type FieldDef = {
  id: Field; label: string; hint?: string; ph: string; max: number;
  req?: boolean; num?: boolean; full?: boolean; area?: boolean; prefix?: string;
};
type StepDef = { name: string; title: string; sub: string; fields: FieldDef[] };

const STEPS: StepDef[] = [
  {
    name: 'You', title: 'First, you.', sub: 'Your own details, so your twin can find you back.',
    fields: [
      { id: 'me_username', label: 'Your Spotify username', ph: 'e.g. tolubeats or profile link', req: true, max: 200 },
      { id: 'me_age', label: 'Your Spotify age', ph: 'e.g. 24', req: true, num: true, max: 3 },
      { id: 'me_location', label: 'Where you are', hint: '(city, country)', ph: 'e.g. Lagos, Nigeria', req: true, full: true, max: 80 },
      { id: 'me_song_title', label: 'A song in your library', hint: '(optional)', ph: 'Song title', max: 120 },
      { id: 'me_song_artist', label: 'Artist', ph: 'Artist', max: 120 },
      { id: 'me_top_artist', label: 'Your top artist this year', hint: '(optional)', ph: 'e.g. Tems', full: true, max: 80 },
    ],
  },
  {
    name: 'Your twin', title: 'Now, your twin.', sub: 'Copy these straight from your audio twin card.',
    fields: [
      { id: 't_location', label: 'What did your card say?', prefix: 'Your audio twin is close to', ph: 'Accra', req: true, full: true, max: 80 },
      { id: 't_age', label: 'Their Spotify age', ph: 'e.g. 27', req: true, num: true, max: 3 },
      { id: 't_username', label: 'Their Spotify username', ph: 'As shown on the card', req: true, max: 200 },
      { id: 't_song_title', label: 'A song from their library', ph: 'Song title', req: true, max: 120 },
      { id: 't_song_artist', label: 'Artist', ph: 'Artist', max: 120 },
    ],
  },
  {
    name: 'You both', title: 'The song you both played.', sub: "This is the strongest clue: you'll both have the same one.",
    fields: [
      { id: 'both_song_title', label: 'Song title', ph: 'e.g. Essence', req: true, max: 120 },
      { id: 'both_song_artist', label: 'Artist', ph: 'e.g. Wizkid', max: 120 },
      { id: 'message', label: 'A note for your twin', hint: '(optional, 200 max)', ph: 'Say hi, or tell them your most-replayed song.', area: true, full: true, max: 200 },
      { id: 'contact', label: 'How to reach you', hint: '(optional, only shown when you match both ways)', ph: 'e.g. Instagram @handle', full: true, max: 80 },
    ],
  },
];

const EMPTY = Object.fromEntries(FIELDS.map((f) => [f, ''])) as Record<Field, string>;
const COVERS = [['#d4fb4a', '#6a3cff'], ['#ff6fb5', '#ff8a3d'], ['#ff8a3d', '#d4fb4a'], ['#b9a4ff', '#ff6fb5']];
const friendly = (e: unknown) =>
  e instanceof ApiError ? (e.status === 429 ? 'Too many tries. Wait a minute and try again.' : e.message) : 'Something went wrong. Please try again.';
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Cover({ seed }: { seed: string }) {
  const [a, b] = COVERS[seed.length % COVERS.length];
  return (
    <svg className="cov" viewBox="0 0 52 52" aria-hidden="true">
      <rect width="52" height="52" rx="10" fill={a} />
      <circle cx="34" cy="20" r="16" fill={b} />
      <rect x="8" y="32" width="22" height="10" rx="5" fill="#150d26" />
    </svg>
  );
}

function Ring({ p }: { p: number }) {
  const c = 2 * Math.PI * 50;
  return (
    <svg className="score" viewBox="0 0 120 120" role="img" aria-label={`${p}% match`}>
      <circle cx="60" cy="60" r="50" fill="none" stroke="#ffffff33" strokeWidth="12" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#d4fb4a" strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 60 60)" />
      <text x="60" y="68" textAnchor="middle" fontFamily="var(--fd, Unbounded), sans-serif" fontWeight="800" fontSize="26" fill="#fff">{p}%</text>
    </svg>
  );
}

export default function AudioTwinApp() {
  const params = useSearchParams();
  const [step, setStep] = useState(0);
  const [vals, setVals] = useState<Record<Field, string>>(EMPTY);
  const [consent, setConsent] = useState(false);
  const [bad, setBad] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<Entry | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [matchErr, setMatchErr] = useState('');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [prefill, setPrefill] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [delArmed, setDelArmed] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const booted = useRef(false);

  const flash = useCallback((t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  const fill = (e: Entry | null) => {
    setVals(e ? (Object.fromEntries(FIELDS.map((f) => [f, e[f] == null ? '' : String(e[f])])) as Record<Field, string>) : EMPTY);
    setConsent(!!e);
  };

  const loadMatches = useCallback(async () => {
    setMatches(null);
    setMatchErr('');
    try { setMatches(await getMatches()); } catch (e) { setMatchErr(friendly(e)); setMatches([]); }
  }, []);

  const loadFeed = useCallback(() => { getFeed().then(setFeed).catch(() => undefined); }, []);

  // Boot: restore my entry, or prefill from a share link (?twin=code).
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    loadFeed();
    (async () => {
      let existing: Entry | null = null;
      try { existing = await getMine(); } catch { /* offline: start fresh */ }
      if (existing) { setMine(existing); fill(existing); loadMatches(); return; }
      const code = params.get('twin');
      if (!code) return;
      try {
        const s = await getShare(code);
        setVals((v) => ({
          ...v,
          me_location: s.t_location,
          t_username: s.me_username,
          t_age: String(s.me_age),
          t_location: s.me_location,
          t_song_title: s.me_song_title ?? '',
          t_song_artist: s.me_song_artist ?? '',
          both_song_title: s.both_song_title,
          both_song_artist: s.both_song_artist ?? '',
        }));
        setPrefill(s.me_username);
      } catch { /* bad or deleted link: ignore */ }
    })();
  }, [params, loadFeed, loadMatches]);

  const set = (id: Field, v: string) => { setVals((o) => ({ ...o, [id]: v })); if (bad === id) setBad(null); };

  function validate(n: number): boolean {
    for (const f of STEPS[n].fields) {
      let v = vals[f.id].trim();
      if (f.id.endsWith('username')) v = cleanUsername(v);
      let msg = '';
      if (f.req && !v) msg = `Please fill in: ${f.label}`;
      else if (f.num && v && (!/^\d+$/.test(v) || +v < 1 || +v > 120)) msg = `${f.label} should be a number from 1 to 120`;
      else if (f.id.endsWith('username') && v.length > 64) msg = `${f.label} looks too long`;
      if (msg) {
        setBad(f.id); setError(msg);
        document.getElementById(f.id)?.focus();
        return false;
      }
    }
    if (n === 1 && cleanUsername(vals.t_username).toLowerCase() === cleanUsername(vals.me_username).toLowerCase()) {
      setBad('t_username'); setError("Your twin's username can't be your own."); return false;
    }
    if (n === 2 && !consent) { setBad('consent'); setError('Please tick the box to continue.'); return false; }
    setBad(null); setError('');
    return true;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!validate(step)) return;
    if (step < 2) { setStep(step + 1); return; }
    setBusy(true);
    try {
      const body: Record<string, unknown> = { consent: true };
      for (const f of FIELDS) {
        let v = vals[f].trim();
        if (f.endsWith('username')) v = cleanUsername(v);
        if (v) body[f] = f.endsWith('_age') ? Number(v) : v;
      }
      const saved = await saveEntry(body);
      setMine(saved);
      setPrefill(null);
      await loadMatches();
      loadFeed();
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }));
    } catch (e) {
      setError(friendly(e));
    } finally {
      setBusy(false);
    }
  }

  const shareUrl = mine && typeof window !== 'undefined' ? `${window.location.origin}/t/${mine.share_code}` : '';
  const shareText = mine
    ? `Looking for my ${YEAR} audio twin: close to ${mine.t_location}, Spotify age ${mine.t_age}, and we both played "${mine.both_song_title}". Is it you?`
    : '';

  async function copy(text: string, ok: string) {
    try { await navigator.clipboard.writeText(text); flash(ok); }
    catch { flash('Couldn’t copy. Press and hold the link to copy it.'); }
  }
  async function nativeShare() {
    if (navigator.share) {
      try { await navigator.share({ title: 'Is this my audio twin?', text: shareText, url: shareUrl }); } catch { /* cancelled */ }
    } else copy(`${shareText} ${shareUrl}`, 'Copied. Paste it anywhere.');
  }
  async function onDelete() {
    if (!delArmed) { setDelArmed(true); window.setTimeout(() => setDelArmed(false), 4000); return; }
    try {
      await deleteEntry();
      setMine(null); setMatches(null); fill(null); setStep(0); setDelArmed(false);
      loadFeed(); flash("Deleted. You're off the list.");
      window.scrollTo({ top: 0 });
    } catch (e) { flash(friendly(e)); }
  }
  function onEdit() {
    fill(mine); setStep(0);
    formRef.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
  }

  const S = STEPS[step];
  const top = matches?.[0];
  const rest = matches?.slice(1) ?? [];
  const feedTexts = feed.length
    ? feed.map((i) => `Age ${i.age} near ${i.from} → looking near ${i.to} · “${i.song}”`)
    : ['Waiting for the first twin hunters…'];

  const myActions = (
    <>
      <button className="ghost" type="button" onClick={onEdit}>Edit my entry</button>
      <button className="ghost" type="button" onClick={onDelete}>{delArmed ? 'Tap again to delete' : 'Delete my entry'}</button>
    </>
  );

  return (
    <>
      <div className="stage">
        <svg className="sticker s1" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l12 30 32 2-25 20 9 32-28-18-28 18 9-32L6 36l32-2z" fill="#d4fb4a" /></svg>
        <svg className="sticker s2" viewBox="0 0 120 60" aria-hidden="true"><path d="M6 40c14-30 24-30 30 0s16 30 24 0 18-30 26 0 14 20 28-10" fill="none" stroke="#ff6fb5" strokeWidth="10" strokeLinecap="round" /></svg>
        <svg className="sticker s3" viewBox="0 0 80 80" aria-hidden="true"><rect x="8" y="8" width="64" height="64" rx="18" fill="#ff8a3d" transform="rotate(14 40 40)" /></svg>

        <form className="card" ref={formRef} onSubmit={onSubmit} noValidate>
          <div className="bars" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
          <div className="ctop"><span>{step + 1} of 3 · {S.name}</span><span>Wrapped {YEAR}</span></div>
          <svg className="art" viewBox="0 0 560 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
              <g id="rec">
                <circle r="54" fill="#150d26" />
                <circle r="44" fill="none" stroke="#ffffff22" strokeWidth="2" />
                <circle r="34" fill="none" stroke="#ffffff22" strokeWidth="2" />
                <circle r="24" fill="none" stroke="#ffffff22" strokeWidth="2" />
                <path d="M-40-30a50 50 0 0 1 30-16" stroke="#ffffff55" strokeWidth="4" fill="none" strokeLinecap="round" />
              </g>
            </defs>
            <g style={{ transform: `translate(${150 + step * 40}px, 60px)` }}><use href="#rec" /><circle r="15" fill="#d4fb4a" /><circle r="3" fill="#150d26" /></g>
            <g style={{ transform: `translate(${410 - step * 40}px, 60px)` }}><use href="#rec" /><circle r="15" fill="#ff6fb5" /><circle r="3" fill="#150d26" /></g>
            <g fill="#fff">
              <rect x="246" y="44" width="8" height="32" rx="4" /><rect x="262" y="30" width="8" height="60" rx="4" />
              <rect x="278" y="20" width="8" height="80" rx="4" /><rect x="294" y="34" width="8" height="52" rx="4" />
              <rect x="310" y="46" width="8" height="28" rx="4" />
            </g>
          </svg>

          <fieldset className="step" key={step}>
            <h2>{S.title}</h2>
            <p className="sub">{S.sub}</p>
            {prefill && step === 0 && (
              <p className="prefill">Your twin details are filled in from @{prefill}&rsquo;s link. Add your own details to check the match.</p>
            )}
            <div className="grid">
              {S.fields.map((f) => {
                const common = {
                  id: f.id,
                  value: vals[f.id],
                  maxLength: f.max,
                  placeholder: f.ph,
                  required: f.req,
                  'aria-invalid': bad === f.id ? true : undefined,
                  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f.id, e.target.value),
                };
                return (
                  <div key={f.id} className={f.full ? 'full' : undefined}>
                    <label htmlFor={f.id}>{f.label} {f.hint && <small>{f.hint}</small>}</label>
                    {f.area ? (
                      <textarea {...common} />
                    ) : f.prefix ? (
                      <div className={`closeto${bad === f.id ? ' bad' : ''}`}><span>{f.prefix}</span><input {...common} /></div>
                    ) : (
                      <input {...common} type={f.num ? 'number' : 'text'} inputMode={f.num ? 'numeric' : undefined} min={f.num ? 1 : undefined} max={f.num ? 120 : undefined}
                        autoComplete={f.id === 'me_username' ? 'username' : 'off'} />
                    )}
                  </div>
                );
              })}
              {step === 2 && (
                <label className="check full" htmlFor="consent">
                  <input id="consent" type="checkbox" checked={consent} aria-invalid={bad === 'consent' ? true : undefined}
                    onChange={(e) => { setConsent(e.target.checked); if (bad === 'consent') setBad(null); }} />
                  I&rsquo;m 13 or older. I&rsquo;m OK with possible twins, and anyone I send my share link to, seeing my username, Spotify age, city and songs.
                </label>
              )}
            </div>
          </fieldset>

          {error && <div className="err" role="alert">{error}</div>}
          <div className="navrow">
            <button className="ghost" type="button" style={{ visibility: step ? 'visible' : 'hidden' }} onClick={() => { setError(''); setBad(null); setStep(step - 1); }}>Back</button>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Matching…' : step < 2 ? 'Next' : mine ? 'Save & re-match' : 'Find my twin'}
            </button>
          </div>
        </form>
      </div>

      <div className="tickwrap">
        <div className="ticker" aria-label="Recent searches"><div className="row">
          {feedTexts.map((t, k) => <span key={'a' + k}>{t}</span>)}
          {feedTexts.map((t, k) => <span key={'b' + k} aria-hidden="true">{t}</span>)}
        </div></div>
      </div>

      {mine && (
        <section ref={resultsRef} aria-live="polite" style={{ textAlign: 'left', paddingTop: 40 }}>
          <div className="wrap">
            {matches === null ? (
              <div className="empty"><h2>Spinning the records…</h2></div>
            ) : matchErr ? (
              <div className="empty"><h2>Couldn&rsquo;t load matches</h2><p>{matchErr}</p><div className="acts" style={{ justifyContent: 'center' }}><button className="btn" type="button" onClick={loadMatches}>Try again</button></div></div>
            ) : !top ? (
              <div className="empty">
                <h2>Your twin hasn&rsquo;t shown up yet.</h2>
                <p>You&rsquo;re saved. We&rsquo;re looking for someone close to <b>{mine.t_location}</b>, Spotify age <b>{mine.t_age}</b>, who also played <b>&ldquo;{mine.both_song_title}&rdquo;</b>. Share your link so they find you.</p>
                <div className="acts" style={{ justifyContent: 'center' }}>{myActions}</div>
              </div>
            ) : (
              <article className="reveal">
                <Ring p={top.score} />
                <div className="kick">{top.mutual || top.score >= 80 ? 'We found your audio twin' : 'Closest twin so far'}</div>
                <h2>@{top.username}</h2>
                <div className="meta">Close to {top.location} · Spotify age {top.age}{top.top_artist ? ` · Top artist ${top.top_artist}` : ''}</div>
                <span className="badge">{verdict(top)}</span>{top.mutual && <span className="badge p">They named you too</span>}
                <ul className="why">{top.reasons.map((r) => reasonText(r, top)).filter(Boolean).map((t) => <li key={t}>{t}</li>)}</ul>
                <div className="songs">
                  <div className="song"><Cover seed={top.both_title} /><div><small>You both played</small><b>{top.both_title}</b>{top.both_artist && <small>{top.both_artist}</small>}</div></div>
                  {top.song_title && <div className="song"><Cover seed={top.song_title} /><div><small>From their library</small><b>{top.song_title}</b>{top.song_artist && <small>{top.song_artist}</small>}</div></div>}
                </div>
                {top.message && <p className="quote">&ldquo;{top.message}&rdquo;</p>}
                {top.contact && <p className="quote">Reach them: {top.contact}</p>}
                <div className="acts">
                  <a className="btn" href={profileUrl(top.username)} target="_blank" rel="noopener noreferrer">Open their Spotify profile</a>
                  {myActions}
                </div>
              </article>
            )}

            <div className="sharebox">
              <h3>Your shareable link</h3>
              <p>Post it anywhere. Whoever opens it sees your twin card, and if they&rsquo;re your twin, their form is pre-filled with your details.</p>
              <div className="linkrow">
                <code>{shareUrl}</code>
                <button className="btn" type="button" onClick={() => copy(shareUrl, 'Link copied')}>Copy link</button>
                <button className="ghost" type="button" onClick={nativeShare}>Share</button>
                <a className="ghost" href={`/t/${mine.share_code}`} target="_blank" rel="noopener">Preview</a>
              </div>
            </div>

            {rest.length > 0 && (
              <div className="more">
                <h3>Other possible twins</h3>
                <div className="cands">
                  {rest.map((t, k) => (
                    <div className="cand" key={k + t.username}>
                      <div className="top"><span className="u">@{t.username}</span><span className="pct">{t.score}%</span></div>
                      <p>{verdict(t)} · close to {t.location} · age {t.age}</p>
                      <p>{t.reasons.slice(0, 2).map((r) => reasonText(r, t)).join(' · ')}</p>
                      <a href={profileUrl(t.username)} target="_blank" rel="noopener noreferrer">View profile</a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <div className={`toast${toast ? ' on' : ''}`} role="status">{toast}</div>
    </>
  );
}
