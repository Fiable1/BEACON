import { SITE_URL } from './env';
import { setting } from './content';
import type { Career, Project, Service, SettingsMap } from './types';

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export function organizationJsonLd(settings: SettingsMap) {
  const address = setting(settings, 'contact.address');
  const email = setting(settings, 'contact.email');
  const phone = setting(settings, 'contact.phone');
  const sameAs = ['social.linkedin', 'social.x', 'social.instagram', 'social.facebook']
    .map((key) => setting(settings, key))
    .filter(Boolean);

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
    alternateName: 'BEACON',
    url: SITE_URL,
    description: setting(settings, 'organization.description'),
    logo: `${SITE_URL}/images/beacon-logo.svg`,
    ...(email ? { email } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(address ? { address: { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'RW' } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    knowsAbout: [
      'Software development',
      'Artificial intelligence',
      'Digital solutions',
      'Cloud and DevOps',
      'UI/UX design',
      'IT consulting',
    ],
  };
}

export function websiteJsonLd(settings: SettingsMap) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: SITE_URL,
    name: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
    publisher: { '@id': ORGANIZATION_ID },
    inLanguage: 'en',
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

export function serviceJsonLd(service: Service, settings: SettingsMap) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.summary,
    serviceType: service.name,
    url: `${SITE_URL}/services/${service.slug}`,
    provider: { '@id': ORGANIZATION_ID },
    areaServed: { '@type': 'Country', name: 'Rwanda' },
    ...(setting(settings, 'organization.name')
      ? { brand: { '@type': 'Brand', name: setting(settings, 'organization.name') } }
      : {}),
  };
}

export function projectJsonLd(project: Project) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.title,
    description: project.summary,
    url: `${SITE_URL}/projects/${project.slug}`,
    ...(project.coverImage?.url ? { image: project.coverImage.url } : {}),
    ...(project.year ? { dateCreated: String(project.year) } : {}),
    creator: { '@id': ORGANIZATION_ID },
  };
}

export function jobPostingJsonLd(career: Career, settings: SettingsMap) {
  const employmentTypeMap: Record<Career['employmentType'], string> = {
    FULL_TIME: 'FULL_TIME',
    PART_TIME: 'PART_TIME',
    CONTRACT: 'CONTRACTOR',
    INTERNSHIP: 'INTERN',
    TEMPORARY: 'TEMPORARY',
  };

  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: career.title,
    description: career.description,
    datePosted: career.postedAt ?? undefined,
    validThrough: career.deadline ?? undefined,
    employmentType: employmentTypeMap[career.employmentType],
    hiringOrganization: {
      '@type': 'Organization',
      name: setting(settings, 'organization.name', 'BEACON Tech Rwanda'),
      sameAs: SITE_URL,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: career.location,
        addressCountry: 'RW',
      },
    },
    ...(career.workMode === 'REMOTE' ? { jobLocationType: 'TELECOMMUTE' } : {}),
    ...(career.salaryRange ? { baseSalary: { '@type': 'MonetaryAmount', value: career.salaryRange } } : {}),
    directApply: true,
    url: `${SITE_URL}/careers/${career.slug}`,
  };
}
