import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Logo } from './Logo';
import { getSettings, setting } from '@/lib/content';
import type { SettingsMap } from '@/lib/types';

function ContactBlock({ settings }: { settings: SettingsMap }) {
  const email = setting(settings, 'contact.email');
  const phone = setting(settings, 'contact.phone');
  const address = setting(settings, 'contact.address');

  return (
    <address className="not-italic">
      <p className="mb-1 font-heading text-[13px] font-semibold uppercase tracking-[0.12em] text-slate">
        Find us
      </p>
      {address ? <p className="text-sm text-white/80">{address}</p> : null}
      {email ? (
        <p className="mt-2 text-sm">
          <a className="text-white/80 hover:text-white" href={`mailto:${email}`}>
            {email}
          </a>
        </p>
      ) : null}
      {phone ? (
        <p className="text-sm">
          <a className="text-white/80 hover:text-white" href={`tel:${phone.replace(/\s+/g, '')}`}>
            {phone}
          </a>
        </p>
      ) : null}
      {!email && !phone ? (
        <p className="mt-2 text-sm text-white/60">
          Use the contact form and our team will respond.
        </p>
      ) : null}
    </address>
  );
}

export async function Footer() {
  const settings = await getSettings();
  const socials = [
    { key: 'social.linkedin', label: 'LinkedIn' },
    { key: 'social.x', label: 'X' },
    { key: 'social.instagram', label: 'Instagram' },
    { key: 'social.facebook', label: 'Facebook' },
  ]
    .map((social) => ({ ...social, href: setting(settings, social.key) }))
    .filter((social) => social.href);

  return (
    <footer className="mt-24 bg-navy text-white">
      <div className="container-page grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo className="h-[22px] w-[140px]" tone="light" />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/70">
            {setting(settings, 'organization.tagline', 'The Power of Transformation.')} We design and
            build software, AI and digital products from Kigali, Rwanda.
          </p>
          {socials.length ? (
            <ul className="mt-6 flex flex-wrap gap-4">
              {socials.map((social) => (
                <li key={social.key}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-white/75 hover:text-white"
                  >
                    {social.label}
                    <ArrowUpRight size={14} />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <nav aria-label="Company">
          <p className="mb-3 font-heading text-[13px] font-semibold uppercase tracking-[0.12em] text-slate">
            Company
          </p>
          <ul className="space-y-2 text-sm">
            {[
              { href: '/about', label: 'About' },
              { href: '/services', label: 'Services' },
              { href: '/projects', label: 'Projects' },
              { href: '/careers', label: 'Careers' },
              { href: '/contact', label: 'Contact' },
            ].map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-white/80 hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Services">
          <p className="mb-3 font-heading text-[13px] font-semibold uppercase tracking-[0.12em] text-slate">
            Services
          </p>
          <ul className="space-y-2 text-sm">
            {[
              'Software Development',
              'AI & Data',
              'UI/UX Design',
              'Cloud & DevOps',
              'Digital Transformation',
              'IT Consulting',
            ].map((label) => (
              <li key={label}>
                <Link href="/services" className="text-white/80 hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <ContactBlock settings={settings} />
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {setting(settings, 'organization.name', 'BEACON Tech Rwanda')}. All
            rights reserved.
          </p>
          <div className="flex gap-5">
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/sitemap.xml" className="hover:text-white">
              Sitemap
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
