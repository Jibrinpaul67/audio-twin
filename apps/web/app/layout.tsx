import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Figtree, Unbounded } from 'next/font/google';
import LiveCount from '@/components/LiveCount';
import { SITE_URL } from '@/lib/config';
import './globals.css';

const display = Unbounded({ subsets: ['latin'], weight: ['600', '800'], variable: '--fd', display: 'swap' });
const body = Figtree({ subsets: ['latin'], weight: ['400', '600', '800'], variable: '--fb', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Audio Twin · find the person behind your Wrapped twin card',
  description: 'Got an audio twin in your Wrapped? Drop what your card said and meet the real person behind it.',
  openGraph: { siteName: 'Audio Twin', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#120c1f', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <nav className="topnav">
          <Link className="logo" href="/" aria-label="Audio Twin home">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="15" cy="20" r="13" fill="#d4fb4a" />
              <circle cx="25" cy="20" r="13" fill="#ff6fb5" style={{ mixBlendMode: 'multiply' }} />
              <circle cx="25" cy="20" r="13" fill="none" stroke="#ff6fb5" strokeWidth="2" />
            </svg>
            Audio Twin
          </Link>
          <LiveCount />
        </nav>
        {children}
        <footer className="band">
<div className="wrap">
  <span>
    Enjoying Audio Twin?{" "}
    <a
      href="https://github.com/sponsors/Jibrinpaul67"
      target="_blank"
      rel="noopener noreferrer"
    >
      Sponsor me on GitHub ❤️
    </a>
  </span>
</div>
          
        </footer>
      </body>
    </html>
  );
}
