import Link from 'next/link';
import { ArrowRight, Briefcase, Clock, MapPin } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { EmptyState } from '@/components/site/EmptyState';
import { Reveal } from '@/components/site/Reveal';
import { CtaBand } from '@/components/site/CtaBand';
import { getCareers, getPage, getSettings, setting } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { EMPLOYMENT_LABELS, WORK_MODE_LABELS } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('careers');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'Careers',
    description:
      seo?.description ||
      page?.heroSubtitle ||
      'Careers and opportunities at BEACON Tech Rwanda.',
    path: '/careers',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

export default async function CareersPage() {
  const [page, careers, settings] = await Promise.all([getPage('careers'), getCareers(), getSettings()]);
  const contactEmail = setting(settings, 'contact.email');

  return (
    <>
      <PageHero
        eyebrow={page?.eyebrow || 'Careers'}
        title={page?.heroTitle || 'Build work that matters.'}
        description={
          page?.heroSubtitle ||
          'Weâ€™re building a team that cares about craft, clarity and real impact. See open roles below.'
        }
      />

      <section className="container-page py-20 sm:py-24">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Open positions</p>
            <h2 className="mt-3 font-heading text-3xl font-bold text-navy">Current opportunities</h2>
          </div>
          {careers.length ? <p className="text-sm text-slate">{careers.length} open role{careers.length === 1 ? '' : 's'}</p> : null}
        </div>

        {careers.length ? (
          <div className="space-y-4">
            {careers.map((career, index) => (
              <Reveal key={career.id} delay={index * 50} from={index % 2 === 0 ? 'left' : 'right'}>
                <Link
                  href={`/careers/${career.slug}`}
                  className="card card-hover group flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <h3 className="font-heading text-xl font-bold text-navy group-hover:text-blue">{career.title}</h3>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate">
                      <span className="inline-flex items-center gap-1.5"><Briefcase size={15} /> {career.department}</span>
                      <span className="inline-flex items-center gap-1.5"><MapPin size={15} /> {career.location}</span>
                      <span className="inline-flex items-center gap-1.5"><Clock size={15} /> {EMPLOYMENT_LABELS[career.employmentType]} Â· {WORK_MODE_LABELS[career.workMode]}</span>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 font-heading text-sm font-semibold text-blue">
                    View role <ArrowRight size={16} />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No open roles right now."
            description={
              contactEmail
                ? `We donâ€™t have published vacancies at the moment. If you think youâ€™d be a great fit, you can introduce yourself at ${contactEmail}.`
                : 'We donâ€™t have published vacancies at the moment. When roles open, they will appear here with full details and an application form.'
            }
            action={
              contactEmail ? (
                <a href={`mailto:${contactEmail}`} className="btn btn-outline">
                  Send an introduction
                </a>
              ) : undefined
            }
          />
        )}
      </section>

      <CtaBand
        title="Want to work with BEACON?"
        description="Even when there are no open roles, weâ€™re always interested in meeting thoughtful builders."
        primary={{ href: '/contact', label: 'Get in touch' }}
        secondary={{ href: '/about', label: 'About BEACON' }}
      />
    </>
  );
}

