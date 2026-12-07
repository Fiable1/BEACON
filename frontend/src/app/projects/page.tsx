import Link from 'next/link';
import { PageHero } from '@/components/site/PageHero';
import { ProjectCard } from '@/components/site/ProjectCard';
import { EmptyState } from '@/components/site/EmptyState';
import { CtaBand } from '@/components/site/CtaBand';
import { getPage, getProjectCategories, getProjects } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ category?: string }> };

export async function generateMetadata() {
  const page = await getPage('projects');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'Projects',
    description:
      seo?.description ||
      page?.heroSubtitle ||
      'Selected work and case studies from BEACON Tech Rwanda.',
    path: '/projects',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

export default async function ProjectsPage({ searchParams }: Props) {
  const { category } = await searchParams;
  const [page, projects, categories] = await Promise.all([getPage('projects'), getProjects(), getProjectCategories()]);
  const active = category?.trim().toLowerCase() || '';
  const filtered = active
    ? projects.filter((p) => p.category?.slug === active || p.category?.name.toLowerCase() === active)
    : projects;

  return (
    <>
      <PageHero
        eyebrow={page?.eyebrow || 'Our work'}
        title={page?.heroTitle || 'Projects built for real impact.'}
        description={
          page?.heroSubtitle ||
          'A look at the products and solutions we deliver. We publish case study details once they are verified with our clients.'
        }
      />

      <section className="container-page py-20 sm:py-24">
        {categories.length > 0 ? (
          <div className="mb-10 flex flex-wrap gap-2">
            <Link
              href="/projects"
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-semibold transition',
                !active ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate hover:text-navy',
              )}
            >
              All
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/projects?category=${encodeURIComponent(cat.slug)}`}
                className={cn(
                  'rounded-full border px-4 py-2 text-sm font-semibold transition',
                  active === cat.slug
                    ? 'border-navy bg-navy text-white'
                    : 'border-line bg-white text-slate hover:text-navy',
                )}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        ) : null}

        {filtered.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project, index) => (
              <ProjectCard key={project.id} project={project} priority={index < 2} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={active ? 'No projects in this category yet.' : 'Case studies are being prepared.'}
            description={
              active
                ? 'Try another category, or view all projects.'
                : 'We only publish project details after they are verified. Get in touch if you would like to hear about relevant work.'
            }
            action={
              active ? (
                <Link href="/projects" className="btn btn-outline">
                  View all projects
                </Link>
              ) : (
                <Link href="/contact" className="btn btn-outline">
                  Ask about our work
                </Link>
              )
            }
          />
        )}
      </section>

      <CtaBand
        title="Want something like this built?"
        description="Tell us what you need and weâ€™ll help you shape the right solution."
      />
    </>
  );
}

