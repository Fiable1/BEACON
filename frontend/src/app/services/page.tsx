import { PageHero } from '@/components/site/PageHero';
import { ServiceCard } from '@/components/site/ServiceCard';
import { EmptyState } from '@/components/site/EmptyState';
import { CtaBand } from '@/components/site/CtaBand';
import { Reveal } from '@/components/site/Reveal';
import { getPage, getServices } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('services');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'Services',
    description:
      seo?.description ||
      page?.heroSubtitle ||
      'Software development, AI & data, UI/UX design, cloud, digital transformation and IT consulting services from BEACON Tech Rwanda.',
    path: '/services',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

export default async function ServicesPage() {
  const [page, services] = await Promise.all([getPage('services'), getServices()]);

  return (
    <>
      <PageHero
        eyebrow={page?.eyebrow || 'Our services'}
        title={page?.heroTitle || 'What we can build with you.'}
        description={
          page?.heroSubtitle ||
          'From strategy and design to engineering and launch, we offer the skills to take a product from idea to reality.'
        }
      />

      <section className="container-page py-20 sm:py-24">
        {services.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <Reveal key={service.id} delay={index * 60} from={index % 2 === 0 ? 'left' : 'right'}>
                <ServiceCard service={service} index={index} />
              </Reveal>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Services are being updated."
            description="Our service details are being finalised. Get in touch and weâ€™ll tell you how we can help with your project."
          />
        )}
      </section>

      <CtaBand
        title="Not sure which service fits?"
        description="Share the problem youâ€™re trying to solve. Weâ€™ll recommend the right approach."
      />
    </>
  );
}

