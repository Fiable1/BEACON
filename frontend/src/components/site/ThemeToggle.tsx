'use client';

import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  return (
    <button
      type="button"
      data-theme-toggle="true"
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-navy transition-colors hover:bg-soft dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
    >
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="block dark:hidden" />
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
