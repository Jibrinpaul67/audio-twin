import { Suspense } from 'react';
import AudioTwinApp from '@/components/AudioTwinApp';

const FAQ: [string, string][] = [
  ['Where do I find my audio twin?', "Open this year's Wrapped in the Spotify app and tap through to your audio twin card. Screenshot it, then copy the details here."],
  ["My twin hasn't joined yet. What now?", 'Your entry stays saved. Share your link, especially with people in the city your card named, and come back. Matches are recalculated every time you open the site.'],
  ['What does my share link show?', "Your username, Spotify age, city, the songs you entered and your note. It never shows your contact. Anyone who opens it can tap “That's me” and their form is pre-filled with your details."],
  ['Who can see what I enter?', 'People who come up as possible twins, plus anyone you send your share link to. Your contact is revealed only when you both name each other. The public ticker shows cities, ages and songs, never usernames.'],
  ['Can I change or delete my entry?', 'Yes. On the device you used, your results show Edit and Delete buttons. Delete removes your entry and your share link stops working.'],
  ['Is this run by Spotify?', "No. Audio Twin is an independent fan project and isn't affiliated with or endorsed by Spotify. We never ask for your Spotify password."],
];

export default function Home() {
  return (
    <main>
      <section className="hero band">
        <h1>
          Your Wrapped gave you an <span style={{ whiteSpace: 'nowrap' }}><span className="hl">audio twin</span>.</span> Now meet them.
        </h1>
        <p className="lead">
          Tell us what your twin card said, add your own details, and we&rsquo;ll match you with the person whose card said the same about you.
        </p>
        <Suspense fallback={<div className="stage"><div className="card" style={{ minHeight: 520 }} /></div>}>
          <AudioTwinApp />
        </Suspense>
      </section>

      <section className="band" id="how">
        <div className="wrap">
          <h2 className="sec">How matching works</h2>
          <div className="how">
            <div><b>1</b><h3>You both enter</h3><p>Every Wrapped twin pair has two halves. You fill in yours; your twin fills in theirs.</p></div>
            <div><b>2</b><h3>Clues cross-check</h3><p>Your twin&rsquo;s username, city, Spotify age and song are checked against everyone&rsquo;s own details, in both directions.</p></div>
            <div><b>3</b><h3>The shared song seals it</h3><p>The song you both played should be identical on both cards, which makes it the strongest clue.</p></div>
            <div><b>4</b><h3>Match both ways</h3><p>When each of you names the other, it&rsquo;s confirmed, and any contact you chose to share is unlocked.</p></div>
          </div>
        </div>
      </section>

      <section className="band" id="faq">
        <div className="wrap">
          <h2 className="sec">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>
    </main>
  );
}
