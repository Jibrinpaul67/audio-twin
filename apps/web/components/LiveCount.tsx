'use client';
import { useEffect, useState } from 'react';
import { getStats } from '@/lib/api';

export default function LiveCount() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getStats().then((s) => alive && setN(s.count)).catch(() => undefined);
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return (
    <span className="pill">
      <i className="dot" />
      <b>{n === null ? '—' : n.toLocaleString()}</b> listeners searching
    </span>
  );
}
