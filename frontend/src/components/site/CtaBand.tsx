import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function CtaBand({
  title = 'Have a project in mind?',
  description = 'Tell us what you are working on. We will reply with the right next step.',
  primary = { href: '/contact', label: 'Start a project' },
  secondary,
}: {
  title?: string;
  description?: string;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <section className="container-page">
      <div className="relative overflow-hidden rounded-panel bg-navy px-6 py-12 text-white sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-blue/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-green/20 blur-3xl" />
        <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 className="font-heading text-3xl font-bold leading-tight sm:text-4xl">{title}</h2>
            <p className="mt-3 text-white/70">{description}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={primary.href} className="btn btn-green">
              {primary.label} <ArrowRight size={16} />
            </Link>
            {secondary ? (
              <Link href={secondary.href} className="btn border-white/20 bg-white/5 text-white hover:bg-white/10">
                {secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
