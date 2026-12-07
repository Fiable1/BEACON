'use client';

import { useEffect, useState } from 'react';
import { Logo } from './Logo';

export function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [hiding, setHiding] = useState(false);

  useEffect(() => {
    const hide = () => setHiding(true);
    const remove = () => setVisible(false);
    const hideTimer = window.setTimeout(hide, 700);
    const removeTimer = window.setTimeout(remove, 1100);
    // Safety fallback: never block the site for long.
    const hardRemove = window.setTimeout(remove, 1800);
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

  if (!visible) return null;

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
