'use client';
import { useState } from 'react';

export default function CopyLink() {
  const [label, setLabel] = useState('Copy this link');
  async function onClick() {
    const url = window.location.href.split('?')[0];
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else { await navigator.clipboard.writeText(url); setLabel('Copied'); }
    } catch {
      /* share sheet dismissed or clipboard refused */
    }
    window.setTimeout(() => setLabel('Copy this link'), 2000);
  }
  return <button className="ghost" type="button" onClick={onClick}>{label}</button>;
}
