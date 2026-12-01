'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

function deviceType(): string {
  const width = window.innerWidth;
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function Analytics() {
  const pathname = usePathname();

  useEffect(() => {
    const send = () => {
      let consent: string | null = null;
      try {
        consent = window.localStorage.getItem('beacon-cookie-consent');
      } catch {
        consent = null;
      }
      if (consent !== 'granted') return;

      const payload = JSON.stringify({
        path: pathname,
        referrer: document.referrer || undefined,
        device: deviceType(),
      });

      fetch('/api/public/analytics/pageview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    };

    send();
    window.addEventListener('beacon-consent-change', send);
    return () => window.removeEventListener('beacon-consent-change', send);
  }, [pathname]);

  return null;
}
