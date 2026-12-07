import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass, HeartHandshake, Lightbulb, ShieldCheck } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { SectionHeading } from '@/components/site/SectionHeading';
import { Reveal } from '@/components/site/Reveal';
import { CtaBand } from '@/components/site/CtaBand';
import { getPage, getSettings, setting } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('about');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'About',
    description:
      seo?.description ||
      page?.heroSubtitle ||
      'Learn about BEACON Tech Rwanda â€” a technology company building software, AI and digital products from Kigali.',
    path: '/about',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

const defaultValues = [
  {
    title: 'Clarity first',
    description: 'We communicate plainly, define scope honestly and keep decisions visible.',
    icon: Compass,
  },
  {
    title: 'Craft that lasts',
    description: 'We build solutions that are maintainable, secure and ready for real use.',
    icon: ShieldCheck,
  },
  {
    title: 'Practical innovation',
    description: 'We use the right technology for the problem, not hype for its own sake.',
    icon: Lightbulb,
  },
  {
    title: 'Partnership',
    description: 'We work alongside our clients and measure success by the outcomes they achieve.',
    icon: HeartHandshake,
  },
];

export default async function AboutPage() {
  const [page, settings] = await Promise.all([getPage('about'), getSettings()]);
  const sections = page?.sections ?? [];
  const mission = sections.find((s) => s.key === 'mission');
  const vision = sections.find((s) => s.key === 'vision');
  const valuesSection = sections.find((s) => s.key === 'values');
  const valueItems = (valuesSection?.items as { title: string; description: string }[] | undefined) ?? [];
  const values = valueItems.length
    ? valueItems.map((item, i) => ({ ...item, icon: defaultValues[i % defaultValues.length].icon }))
    : defaultValues;
  const location = setting(settings, 'contact.address', 'Norrsken House Kigali, Rwanda');
  const approach = (sections.find((s) => s.key === 'approach')?.items as { title: string; description: string }[] | undefined) ?? [
    { title: 'Listen and understand', description: 'We start with the problem, the people affected and the outcome that matters.' },
    { title: 'Design the right solution', description: 'We shape a clear plan, user experience and technical approach before building.' },
    { title: 'Build, launch, support', description: 'We deliver in focused steps, test properly and hand over with confidence.' },
  ];

  return (
    <>
      <PageHero
        eyebrow={page?.eyebrow || 'About BEACON'}
        title={page?.heroTitle || 'Technology built with purpose.'}
        description={
          page?.heroSubtitle ||
          'BEACON Tech Rwanda is a technology company based in Kigali. We help businesses, institutions and communities solve real problems through software, data and thoughtful design.'
        }
      />

      <section className="container-page py-20 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal from="left">
            <div>
              <p className="eyebrow">Our mission</p>
              <h2 className="mt-3 font-heading text-3xl font-bold leading-tight sm:text-4xl">
                {mission?.heading || 'Make transformation practical.'}
              </h2>
              <p className="lead mt-5">
                {mission?.body ||
                  'We exist to help organisations in Rwanda and beyond turn ideas into reliable digital products. That means clear thinking, honest delivery and technology that people can actually use.'}
              </p>
            </div>
          </Reveal>
          <Reveal delay={100} from="right">
            <div className="card h-full bg-soft/60">
              <p className="eyebrow">Our vision</p>
              <h3 className="mt-3 font-heading text-2xl font-bold text-navy">
                {vision?.heading || 'A trusted technology partner for Africaâ€™s next builders.'}
              </h3>
              <p className="mt-4 leading-relaxed text-slate">
                {vision?.body ||
                  'We see a future where ambitious teams have access to world-class engineering and design close to home â€” and where the products we build create lasting value for the people who use them.'}
              </p>
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-line bg-white p-4">
                <CheckCircle2 className="mt-0.5 shrink-0 text-green-dark" size={18} />
                <p className="text-sm text-slate">
                  <span className="font-semibold text-navy">Based in Kigali.</span> {location}. We work with clients locally and remotely.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-line bg-soft/70 py-20 sm:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow="Our values"
            title={valuesSection?.heading || 'The principles behind our work.'}
            description={valuesSection?.body || 'How we show up for our clients, our community and each other.'}
            align="center"
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value, index) => {
              const Icon = value.icon;
              return (
                <Reveal key={value.title} delay={index * 70} from={index % 2 === 0 ? 'left' : 'right'}>
                  <div className="card h-full">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-green">
                      <Icon size={20} />
                    </span>
                    <h3 className="mt-4 font-heading text-lg font-bold">{value.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate">{value.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-page py-20 sm:py-24">
        <SectionHeading
          eyebrow="How we work"
          title="A process built for clarity."
          description="From the first conversation to handover, we keep the work structured and the communication honest."
          align="center"
        />
        <div className="mx-auto mt-12 grid max-w-4xl gap-6">
          {approach.map((step, index) => (
            <Reveal key={step.title} delay={index * 70}>
              <div className="flex gap-5 rounded-card border border-line bg-white p-6">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green/20 font-heading text-sm font-bold text-green-dark">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-heading text-lg font-bold text-navy">{step.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-slate">{step.description}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href="/services" className="inline-flex items-center gap-2 font-heading text-sm font-semibold text-blue">
            See what we do <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <CtaBand
        title="Want to build something with us?"
        description="Tell us about your idea or challenge. Weâ€™ll help you figure out the right next step."
      />
    </>
  );
}

