import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { SectionHeading } from '@/components/site/SectionHeading';
import { ProjectCard } from '@/components/site/ProjectCard';
import { CtaBand } from '@/components/site/CtaBand';
import { Reveal } from '@/components/site/Reveal';
import { getProjects, getService, getServices } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const service = await getService(slug);
  if (!service) return buildMetadata({ title: 'Service', description: 'Service details.', path: `/services/${slug}` });
  const seo = service.seo;
  return buildMetadata({
    title: seo?.title || service.name,
    description: seo?.description || service.summary || service.tagline,
    path: `/services/${service.slug}`,
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="card h-full">
      <h2 className="font-heading text-xl font-bold text-navy">{title}</h2>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green-dark" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ServiceDetailPage({ params }: Props) {
  const { slug } = await params;
  const [service, allServices, projects] = await Promise.all([getService(slug), getServices(), getProjects()]);
  if (!service) notFound();

  const relatedProjects = projects.filter((p) =>
    p.services?.some((s) => s.service.slug === service.slug || s.service.id === service.id),
  );
  const otherServices = allServices.filter((s) => s.slug !== service.slug).slice(0, 3);

  return (
    <>
      <PageHero
        eyebrow="Service"
        title={service.name}
        description={service.tagline || service.summary}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/contact" className="btn btn-primary">
            Discuss this service <ArrowRight size={16} />
          </Link>
          <Link href="/services" className="btn btn-outline">
            <ArrowLeft size={16} /> All services
          </Link>
        </div>
      </PageHero>

      <section className="container-page py-20 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <p className="eyebrow">Overview</p>
            <h2 className="mt-3 font-heading text-3xl font-bold text-navy">What this service covers</h2>
            <div className="prose-site mt-6">
              {(service.description || service.summary)
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
            </div>
          </div>
          <div className="rounded-panel border border-line bg-soft/60 p-8">
            <p className="eyebrow">Good fit for</p>
            <h3 className="mt-3 font-heading text-xl font-bold text-navy">When teams usually need this</h3>
            <p className="mt-3 leading-relaxed text-slate">
              {service.summary || 'Tell us what you are building and we’ll confirm the best way to help.'}
            </p>
            <div className="mt-6 border-t border-line pt-6">
              <p className="text-sm font-semibold text-navy">Need a tailored scope?</p>
              <p className="mt-1 text-sm text-slate">Every project is scoped around your goals, timeline and constraints.</p>
              <Link href={`/contact?service=${encodeURIComponent(service.name)}`} className="btn btn-primary btn-sm mt-5">
                Request a quote
              </Link>
            </div>
          </div>
        </div>

        {service.capabilities.length || service.deliverables.length || service.benefits.length ? (
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <ListBlock title="Capabilities" items={service.capabilities} />
            <ListBlock title="What you get" items={service.deliverables} />
            <ListBlock title="Benefits" items={service.benefits} />
          </div>
        ) : null}
      </section>

      {relatedProjects.length ? (
        <section className="border-y border-line bg-soft/70 py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading
              eyebrow="Related work"
              title="Projects in this area."
              description="Examples of work connected to this service."
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {relatedProjects.slice(0, 3).map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {otherServices.length ? (
        <section className="container-page py-20 sm:py-24">
          <div className="flex items-end justify-between gap-6">
            <SectionHeading eyebrow="More services" title="Explore other ways we can help." />
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherServices.map((s) => (
              <Reveal key={s.id}>
                <Link href={`/services/${s.slug}`} className="card card-hover group flex h-full flex-col">
                  <p className="font-heading text-lg font-bold text-navy group-hover:text-blue">{s.name}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate">{s.tagline || s.summary}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue">
                    Learn more <ArrowRight size={15} />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      <CtaBand
        title={`Ready to talk about ${service.name.toLowerCase()}?`}
        description="Share your goals and we’ll come back with a clear, practical next step."
        primary={{ href: `/contact?service=${encodeURIComponent(service.name)}`, label: 'Start a project' }}
      />
    </>
  );
}
