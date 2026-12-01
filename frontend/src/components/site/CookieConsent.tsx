'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'beacon-cookie-consent';

export function CookieConsent() {
  const [decision, setDecision] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setDecision(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      setDecision(null);
    }
    setReady(true);
  }, []);

  const choose = (value: 'granted' | 'denied') => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
      document.cookie = `${STORAGE_KEY}=${value}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Storage may be unavailable; the choice simply is not persisted.
    }
    setDecision(value);
    window.dispatchEvent(new Event('beacon-consent-change'));
  };

  if (!ready || decision) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-3 bottom-3 z-[70] rounded-panel border border-line bg-white p-5 shadow-lift sm:left-auto sm:w-[420px]"
    >
      <p className="font-heading text-sm font-bold text-navy">Privacy and analytics</p>
      <p className="mt-1.5 text-sm leading-relaxed text-slate">
        We use essential cookies to operate the site. With your permission we also collect anonymous page
        analytics to improve it. Read our{' '}
        <Link href="/privacy" className="font-semibold text-blue underline">
          privacy notice
        </Link>
        .
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => choose('granted')} className="btn btn-primary btn-sm">
          Accept analytics
        </button>
        <button type="button" onClick={() => choose('denied')} className="btn btn-outline btn-sm">
          Essential only
        </button>
      </div>
    </div>
  );
}
