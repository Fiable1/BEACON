'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '@/lib/cn';

const links = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/services', label: 'Services' },
  { href: '/projects', label: 'Projects' },
  { href: '/careers', label: 'Careers' },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b bg-white/95 transition-shadow dark:bg-[#0b1628]/95',
        scrolled
          ? 'border-line shadow-[0_10px_30px_rgba(8,18,32,0.06)] dark:border-white/10 dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]'
          : 'border-transparent',
      )}
    >
      <div className="container-page flex h-[72px] items-center justify-between gap-5">
        <Link href="/" aria-label="BEACON home" className="shrink-0 py-2">
          <Logo className="h-[22px] w-[140px]" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'inline-flex items-center border-b-2 py-1.5 font-sans text-[14px] font-medium transition',
                isActive(link.href)
                  ? 'border-blue text-navy dark:text-white'
                  : 'border-transparent text-slate hover:text-navy dark:text-slate-300 dark:hover:text-white',
              )}
              aria-current={isActive(link.href) ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <ThemeToggle />
          <Link href="/contact" className="btn btn-primary btn-sm">
            Start a project
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="grid h-11 w-11 place-items-center rounded-full border border-line text-navy dark:border-white/15 dark:text-white"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="border-t border-line bg-white dark:border-white/10 dark:bg-[#0b1628] lg:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col gap-1 py-4">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-xl px-4 py-3 font-heading text-[15px] font-medium',
                  isActive(link.href) ? 'bg-soft text-navy dark:bg-white/10 dark:text-white' : 'text-slate dark:text-slate-300',
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link href="/contact" className="btn btn-primary mt-2">
              Start a project
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
