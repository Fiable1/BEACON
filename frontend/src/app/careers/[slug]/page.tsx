import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Briefcase, CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { CtaBand } from '@/components/site/CtaBand';
import { getCareer } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { EMPLOYMENT_LABELS, WORK_MODE_LABELS } from '@/lib/types';
import { ApplyForm } from './ApplyForm';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const career = await getCareer(slug);
  if (!career) return buildMetadata({ title: 'Career', description: 'Career opportunity at BEACON.', path: `/careers/${slug}` });
  const seo = career.seo;
  return buildMetadata({
    title: seo?.title || career.title,
    description: seo?.description || `${career.title} at BEACON Tech Rwanda. ${career.location}.`,
    path: `/careers/${career.slug}`,
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <h2 className="font-heading text-2xl font-bold text-navy">{title}</h2>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed text-slate">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green-dark" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function CareerDetailPage({ params }: Props) {
  const { slug } = await params;
  const career = await getCareer(slug);
  if (!career) notFound();

  const deadline = career.deadline ? new Date(career.deadline) : null;
  const deadlinePassed = deadline ? deadline.getTime() < Date.now() : false;

  return (
    <>
      <PageHero eyebrow="Career opportunity" title={career.title} description={`${career.department} · ${career.location}`}>
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate">
          <span className="inline-flex items-center gap-1.5"><Briefcase size={15} /> {EMPLOYMENT_LABELS[career.employmentType]}</span>
          <span className="inline-flex items-center gap-1.5"><Clock size={15} /> {WORK_MODE_LABELS[career.workMode]}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin size={15} /> {career.location}</span>
          <span className="inline-flex items-center gap-1.5"><Users size={15} /> {career.positions} position{career.positions === 1 ? '' : 's'}</span>
          {deadline ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} /> Deadline: {deadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          ) : null}
        </div>
        <div className="mt-8">
          <Link href="/careers" className="inline-flex items-center gap-2 font-heading text-sm font-semibold text-blue">
            <ArrowLeft size={16} /> All openings
          </Link>
        </div>
      </PageHero>

      <section className="container-page py-20 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
          <div className="space-y-10">
            <div>
              <h2 className="font-heading text-2xl font-bold text-navy">About the role</h2>
              <div className="prose-site mt-5">
                {career.description.split(/\n{2,}/).filter(Boolean).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>
            <BulletList title="Responsibilities" items={career.responsibilities} />
            <BulletList title="Requirements" items={career.requirements} />
            <BulletList title="Nice to have" items={career.niceToHave} />
            {career.salaryRange ? (
              <div className="card bg-soft/60">
                <p className="text-sm font-semibold text-navy">Compensation</p>
                <p className="mt-1 text-slate">{career.salaryRange}</p>
              </div>
            ) : null}
          </div>

          <div>
            <div className="sticky top-24 rounded-panel border border-line bg-white p-6 shadow-card sm:p-8">
              <p className="eyebrow">Apply</p>
              <h2 className="mt-3 font-heading text-2xl font-bold text-navy">Apply for this role</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate">
                Submit your details and CV. We review every application and will follow up if there’s a fit.
              </p>
              <div className="mt-6">
                {deadlinePassed ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    This vacancy’s application deadline has passed. You can still reach us through the contact page.
                  </div>
                ) : (
                  <ApplyForm slug={career.slug} />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBand
        title="Have a question about this role?"
        description="Reach out and we’ll be happy to clarify."
        primary={{ href: '/contact', label: 'Contact us' }}
        secondary={{ href: '/careers', label: 'See all roles' }}
      />
    </>
  );
}
