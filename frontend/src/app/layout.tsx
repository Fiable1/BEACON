import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { JsonLd } from '@/components/site/JsonLd';
import { CookieConsent } from '@/components/site/CookieConsent';
import { Analytics } from '@/components/site/Analytics';
import { getSettings, setting } from '@/lib/content';
import { organizationJsonLd, websiteJsonLd } from '@/lib/jsonld';
import { SITE_URL } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const title = setting(settings, 'seo.defaultTitle', 'BEACON Tech Rwanda - The Power of Transformation');
  const description = setting(
    settings,
    'seo.defaultDescription',
    'BEACON builds intelligent software, digital solutions and products for businesses, institutions and communities in Rwanda.',
  );
  const template = setting(settings, 'seo.titleTemplate', '%s | BEACON Tech Rwanda');

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template },
    description,
    applicationName: 'BEACON Tech Rwanda',
    authors: [{ name: setting(settings, 'organization.name', 'BEACON Tech Rwanda') }],
    creator: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
    alternates: { canonical: SITE_URL },
    openGraph: {
      type: 'website',
      siteName: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
      title,
      description,
      url: SITE_URL,
      locale: 'en_RW',
      images: [{ url: '/images/og-default.png', width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/images/og-default.png'] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    icons: {
      icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
      apple: [{ url: '/apple-touch-icon.png' }],
    },
    manifest: '/manifest.webmanifest',
  };
}

export const viewport: Viewport = {
  themeColor: '#081220',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Open+Sans:wght@400;500;600&family=Poppins:wght@500;600;700;800&family=Syne:wght@600;700;800&display=swap"
        />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
        <CookieConsent />
        <Analytics />
        <JsonLd data={[organizationJsonLd(settings), websiteJsonLd(settings)]} />
      </body>
    </html>
  );
}
