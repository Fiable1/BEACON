'use client';

import { useEffect, useState } from 'react';
import { Logo } from './Logo';

const KEY = 'beacon_splash_seen';

export function SplashScreen() {
  const [show, setShow] = useState(false);
  const [hiding, setHiding] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY) === '1') return;
      sessionStorage.setItem(KEY, '1');
    } catch {
      // If storage is unavailable, show once for this mount only.
    }

    setShow(true);
    const hide = () => setHiding(true);
    const remove = () => setShow(false);
    const hideTimer = window.setTimeout(hide, 900);
    const removeTimer = window.setTimeout(remove, 1300);
    const hardRemove = window.setTimeout(remove, 2000);
    window.addEventListener('pointerdown', hide, { once: true });
    window.addEventListener('keydown', hide, { once: true });
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(removeTimer);
      window.clearTimeout(hardRemove);
      window.removeEventListener('pointerdown', hide);
      window.removeEventListener('keydown', hide);
    };
  }, []);

  if (!show) return null;

  return (
    <div
      className={`splash-screen ${hiding ? 'splash-hide' : ''}`}
      aria-hidden="true"
      onClick={() => setHiding(true)}
    >
      <div className="text-center">
        <div className="splash-logo">
          <Logo className="mx-auto h-[34px] w-[220px] sm:h-[42px] sm:w-[280px]" tone="light" />
        </div>
        <p className="splash-tag">The Power of Transformation</p>
      </div>
    </div>
  );
}
