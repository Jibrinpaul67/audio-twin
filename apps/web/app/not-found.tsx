import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="band sharepage">
      <div className="empty">
        <h2>This twin link has gone quiet.</h2>
        <p>It may have been deleted, or the link was copied incompletely. You can still find your own audio twin.</p>
        <div className="acts" style={{ justifyContent: 'center' }}>
          <Link className="btn" href="/">Find my audio twin</Link>
        </div>
      </div>
    </main>
  );
}
