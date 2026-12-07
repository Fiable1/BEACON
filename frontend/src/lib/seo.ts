import type { Metadata } from 'next';
import { SITE_URL } from './env';
import { getSettings, setting } from './content';
import type { SeoMetadata } from './types';

export function absoluteUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

interface MetadataInput {
  title?: string | null;
  description?: string | null;
  path: string;
  image?: string | null;
  noIndex?: boolean;
  type?: 'website' | 'article';
  publishedTime?: string | null;
  modifiedTime?: string | null;
}

export async function buildMetadata(input: MetadataInput): Promise<Metadata> {
  const settings = await getSettings();
  const defaultTitle = setting(settings, 'seo.defaultTitle', 'BEACON Tech Rwanda');
  const defaultDescription = setting(
    settings,
    'seo.defaultDescription',
    'BEACON builds intelligent software, digital solutions and products for businesses, institutions and communities in Rwanda.',
  );
  const title = input.title?.trim() || defaultTitle;
  const description = input.description?.trim() || defaultDescription;
  const url = absoluteUrl(input.path);
  const image = absoluteUrl(input.image || '/images/og-default.svg');

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: input.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      type: input.type ?? 'website',
      siteName: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
      title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      locale: 'en_RW',
      ...(input.publishedTime ? { publishedTime: input.publishedTime } : {}),
      ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export function metadataFromSeo(
  seo: SeoMetadata | null | undefined,
  fallback: { title: string; description: string; path: string; image?: string | null },
): MetadataInput {
  return {
    title: seo?.title || fallback.title,
    description: seo?.description || fallback.description,
    path: fallback.path,
    image: seo?.ogImage?.url || fallback.image,
    noIndex: seo?.noIndex ?? false,
  };
}

