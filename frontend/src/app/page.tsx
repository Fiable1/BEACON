import Link from 'next/link';
import { ArrowRight, Check, Compass, Layers, Rocket } from 'lucide-react';
import { getPage, getProjects, getServices, getSettings, setting } from '@/lib/content';
import { ServiceGallery } from '@/components/site/ServiceGallery';
import { ServiceCard } from '@/components/site/ServiceCard';
import { ProjectCard } from '@/components/site/ProjectCard';
import { SectionHeading } from '@/components/site/SectionHeading';
import { EmptyState } from '@/components/site/EmptyState';
import { CtaBand } from '@/components/site/CtaBand';
import { Reveal } from '@/components/site/Reveal';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('home');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'BEACON Tech Rwanda',
    description: seo?.description || page?.heroSubtitle || undefined,
    path: '/',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

export default async function HomePage() {
  const [page, services, projects, settings] = await Promise.all([
    getPage('home'),
    getServices(),
    getProjects(),
    getSettings(),
  ]);
  const featured = projects.filter((project) => project.featured).slice(0, 3);
  const steps = (page?.sections ?? []).find((section) => section.key === 'approach')?.items as
    | { title: string; description: string }[]
    | undefined;
  const email = setting(settings, 'contact.email');

  return (
    <>
      <section className="overflow-hidden border-b border-line bg-gradient-to-b from-soft to-white">
        <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-[0.92fr_1.08fr] lg:py-24">
          <Reveal from="left">
            <p className="eyebrow">{page?.eyebrow || 'BEACON Tech Rwanda'}</p>
            <h1 className="mt-5 font-heading text-[clamp(2.6rem,6vw,4.6rem)] font-extrabold leading-[1.05] tracking-[-0.03em]">
              {page?.heroTitle || 'The Power of Transformation.'}
            </h1>
            <p className="lead mt-6 max-w-xl">
              {page?.heroSubtitle ||
                'We build intelligent technology, digital solutions and products that move businesses and communities forward.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/contact" className="btn btn-primary">
                Start a project <ArrowRight size={17} />
              </Link>
              <Link href="/services" className="btn btn-outline">
                Explore our services
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold uppercase tracking-wider text-slate">
              <span>Software</span>
              <span className="h-1 w-1 rounded-full bg-green-dark" />
              <span>AI &amp; Data</span>
              <span className="h-1 w-1 rounded-full bg-green-dark" />
              <span>Design</span>
              <span className="h-1 w-1 rounded-full bg-green-dark" />
              <span>Cloud</span>
            </div>
          </Reveal>

          <Reveal from="right" delay={120}>
            <ServiceGallery services={services} />
          </Reveal>
        </div>
      </section>

      {services.length ? (
        <section className="container-page py-20 sm:py-24">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow="What we do"
              title="Services built around real problems."
              description="From first idea to reliable product, we bring the right mix of strategy, design and engineering."
            />
            <Link href="/services" className="inline-flex shrink-0 items-center gap-2 font-heading text-sm font-semibold text-blue">
              All services <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <Reveal key={service.id} delay={index * 60} from={index % 2 === 0 ? 'left' : 'right'}>
                <ServiceCard service={service} index={index} />
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      <section className="border-y border-line bg-soft/70 py-20 sm:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow="How we work"
            title={steps ? 'Getting started is simple.' : 'Clear steps, no guesswork.'}
            description="A straightforward process that keeps you informed from the first conversation to launch."
            align="center"
          />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {(steps?.length
              ? steps
              : [
                  { title: 'Share your project', description: 'Tell us what you are building and the problems you need to solve.' },
                  { title: 'Shape the plan', description: 'We agree scope, approach and deliverables together before work begins.' },
                  { title: 'Build and hand over', description: 'We build, test, launch and make sure your team can run it confidently.' },
                ]
            ).map((step, index) => {
              const Icon = [Compass, Layers, Rocket][index] ?? Check;
              return (
                <Reveal key={step.title} delay={index * 80} from={index % 2 === 0 ? 'left' : 'right'}>
                  <div className="card h-full text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-navy text-white dark:bg-blue">
                      <Icon size={20} />
                    </span>
                    <h3 className="mt-5 font-heading text-lg font-bold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate">{step.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-page py-20 sm:py-24">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Selected work"
            title="Work we have delivered."
            description="Published case studies appear here once project details are verified and approved."
          />
          <Link href="/projects" className="inline-flex shrink-0 items-center gap-2 font-heading text-sm font-semibold text-blue">
            All projects <ArrowRight size={16} />
          </Link>
        </div>
        <div className="mt-10">
          {featured.length ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Case studies are being prepared."
              description="We publish project details only after they are verified with our clients. Check back soon or get in touch to ask about a specific area of work."
              action={
                <Link href="/contact" className="btn btn-outline">
                  Ask us about our work
                </Link>
              }
            />
          )}
        </div>
      </section>

      <CtaBand
        title={email ? 'Letâ€™s talk about your project.' : 'Tell us what you are building.'}
        description="Share a short brief and we will get back to you with the right next step."
        secondary={{ href: '/about', label: 'Learn more about us' }}
      />
    </>
  );
}

