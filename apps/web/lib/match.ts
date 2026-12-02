import type { Match } from './api';

/** Turns the API's reason codes into sentences. React escapes these strings. */
export function reasonText(r: string, t: Match): string {
  switch (r) {
    case 'named': return `They're @${t.username}, the exact username your card showed`;
    case 'named_you': return 'Their card named you as their twin';
    case 'both_song': return `You both played “${t.both_title}”`;
    case 'both_artist': return `Same artist on that song too: ${t.both_artist}`;
    case 'their_loc': return `They're in ${t.location}, where your twin was`;
    case 'your_loc': return 'Their twin was close to where you are';
    case 'their_age': return `Spotify age ${t.age}, same as your twin's`;
    case 'your_age': return "Their twin's Spotify age matches yours";
    case 'their_song': return `“${t.song_title}” is in their library, the song your card showed`;
    case 'your_song': return 'Your library song showed up on their card';
    default: return '';
  }
}

export const verdict = (t: Match) =>
  t.mutual ? 'Confirmed both ways' : t.score >= 80 ? "It's a match" : t.score >= 50 ? 'Strong signal' : 'Possible twin';
