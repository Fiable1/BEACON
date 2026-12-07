import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { ProjectCard } from '@/components/site/ProjectCard';
import { CtaBand } from '@/components/site/CtaBand';
import { getProject, getProjects } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return buildMetadata({ title: 'Project', description: 'Project case study.', path: `/projects/${slug}` });
  const seo = project.seo;
  return buildMetadata({
    title: seo?.title || project.title,
    description: seo?.description || project.summary,
    path: `/projects/${project.slug}`,
    image: seo?.ogImage?.url || project.coverImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

function DetailBlock({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <div className="prose-site mt-4">
        {value.split(/\n{2,}/).filter(Boolean).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>
    </div>
  );
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const [project, allProjects] = await Promise.all([getProject(slug), getProjects()]);
  if (!project) notFound();

  const more = allProjects.filter((p) => p.slug !== project.slug).slice(0, 2);

  return (
    <>
      <PageHero
        eyebrow={project.category?.name || 'Case study'}
        title={project.title}
        description={project.summary}
      >
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate">
          {project.client ? <span><span className="font-semibold text-navy">Client:</span> {project.client}</span> : null}
          {project.year ? <span><span className="font-semibold text-navy">Year:</span> {project.year}</span> : null}
        </div>
        <div className="mt-8">
          <Link href="/projects" className="inline-flex items-center gap-2 font-heading text-sm font-semibold text-blue">
            <ArrowLeft size={16} /> Back to projects
          </Link>
        </div>
      </PageHero>

      {project.coverImage?.url ? (
        <section className="container-page -mt-2 pb-4 pt-10 sm:pt-14">
          <div className="relative aspect-[16/7] overflow-hidden rounded-panel border border-line bg-soft">
            <Image
              src={project.coverImage.url}
              alt={project.coverImage.alt || project.title}
              fill
              priority
              sizes="(max-width: 1200px) 100vw, 1180px"
              className="object-cover"
            />
          </div>
        </section>
      ) : null}

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-12">
            <DetailBlock label="The challenge" value={project.challenge} />
            <DetailBlock label="The solution" value={project.solution || project.description} />
            {project.outcomes?.length ? (
              <div>
                <p className="eyebrow">Outcomes</p>
                <ul className="mt-5 space-y-3">
                  {project.outcomes.map((outcome) => (
                    <li key={outcome} className="flex gap-3 leading-relaxed text-slate">
                      <CheckCircle2 size={18} className="mt-1 shrink-0 text-green-dark" />
                      <span>{outcome}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <aside className="space-y-6">
            <div className="card bg-soft/60">
              <p className="eyebrow">Project details</p>
              <dl className="mt-5 space-y-4 text-sm">
                {project.category ? (
                  <div>
                    <dt className="font-semibold text-navy">Category</dt>
                    <dd className="mt-1 text-slate">{project.category.name}</dd>
                  </div>
                ) : null}
                {project.year ? (
                  <div>
                    <dt className="font-semibold text-navy">Year</dt>
                    <dd className="mt-1 text-slate">{project.year}</dd>
                  </div>
                ) : null}
                {project.client ? (
                  <div>
                    <dt className="font-semibold text-navy">Client</dt>
                    <dd className="mt-1 text-slate">{project.client}</dd>
                  </div>
                ) : null}
                {project.services?.length ? (
                  <div>
                    <dt className="font-semibold text-navy">Services</dt>
                    <dd className="mt-2 flex flex-wrap gap-2">
                      {project.services.map(({ service }) => (
                        <Link key={service.id} href={`/services/${service.slug}`} className="tag hover:bg-green/30">
                          {service.name}
                        </Link>
                      ))}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {project.technologies?.length ? (
              <div className="card">
                <p className="font-heading text-base font-bold text-navy">Technologies</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {project.technologies.map((tech) => (
                    <span key={tech} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-slate">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        {project.gallery?.length ? (
          <div className="mt-16">
            <p className="eyebrow">Gallery</p>
            <h2 className="mt-3 font-heading text-2xl font-bold text-navy">More from this project</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {project.gallery.map((item) => (
                <figure key={item.id} className="overflow-hidden rounded-card border border-line bg-soft">
                  <div className="relative aspect-[16/10]">
                    <Image
                      src={item.media.url}
                      alt={item.media.alt || item.caption || project.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                  {item.caption ? <figcaption className="px-4 py-3 text-sm text-slate">{item.caption}</figcaption> : null}
                </figure>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {more.length ? (
        <section className="border-t border-line bg-soft/50 py-16">
          <div className="container-page">
            <div className="flex items-end justify-between gap-6">
              <div>
                <p className="eyebrow">More work</p>
                <h2 className="mt-3 font-heading text-2xl font-bold text-navy">See more projects</h2>
              </div>
              <Link href="/projects" className="inline-flex items-center gap-2 font-heading text-sm font-semibold text-blue">
                All projects <ArrowRight size={16} />
              </Link>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {more.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div className="mt-10">
        <CtaBand
          title="Want a similar result?"
          description="Tell us about your project and we’ll help you plan the right approach."
        />
      </div>
    </>
  );
}
