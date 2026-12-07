import { Suspense } from 'react';
import Image from 'next/image';
import { Mail, MapPin, Phone, ArrowUpRight } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { getPage, getServices, getSettings, setting } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { ContactForm } from './ContactForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('contact');
  const seo = page?.seo;
  return buildMetadata({
    title: seo?.title || page?.heroTitle || 'Contact',
    description:
      seo?.description ||
      page?.heroSubtitle ||
      'Contact BEACON Tech Rwanda to discuss a project, partnership or general enquiry.',
    path: '/contact',
    image: seo?.ogImage?.url || '/images/og-default.svg',
    noIndex: seo?.noIndex ?? false,
  });
}

export default async function ContactPage() {
  const [page, services, settings] = await Promise.all([getPage('contact'), getServices(), getSettings()]);
  const email = setting(settings, 'contact.email');
  const phone = setting(settings, 'contact.phone');
  const whatsapp = setting(settings, 'contact.whatsapp');
  const address = setting(settings, 'contact.address', 'Norrsken House Kigali, Rwanda');
  const hours = setting(settings, 'contact.hours');

  return (
    <>
      <PageHero
        eyebrow={page?.eyebrow || 'Contact us'}
        title={page?.heroTitle || 'Letâ€™s build something meaningful.'}
        description={
          page?.heroSubtitle ||
          'Tell us about your project or question. Weâ€™ll respond with the right next step.'
        }
      />

      <section className="container-page py-20 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <p className="eyebrow">Get in touch</p>
            <h2 className="mt-3 font-heading text-3xl font-bold text-navy">Start the conversation.</h2>
            <p className="mt-4 leading-relaxed text-slate">
              Share as much detail as you can â€” what youâ€™re building, the problem youâ€™re solving, and any timeline you have in mind.
            </p>

            <div className="mt-10 space-y-6">
              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft text-navy ring-1 ring-line">
                  <MapPin size={20} />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy">Office</p>
                  <p className="mt-1 text-sm text-slate">{address || 'Kigali, Rwanda'}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft text-navy ring-1 ring-line">
                  <Mail size={20} />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy">Email</p>
                  {email ? (
                    <a href={`mailto:${email}`} className="mt-1 block text-sm text-blue hover:underline">
                      {email}
                    </a>
                  ) : (
                    <p className="mt-1 text-sm text-slate">Use the form and weâ€™ll route your message to the right person.</p>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft text-navy ring-1 ring-line">
                  <Phone size={20} />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy">Phone / WhatsApp</p>
                  {phone || whatsapp ? (
                    <div className="mt-1 space-y-1 text-sm">
                      {phone ? <a href={`tel:${phone.replace(/\s+/g, '')}`} className="block text-blue hover:underline">{phone}</a> : null}
                      {whatsapp ? <p className="text-slate">WhatsApp: {whatsapp}</p> : null}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate">Phone details will be published once confirmed.</p>
                  )}
                </div>
              </div>
            </div>

            {hours ? (
              <div className="mt-10 rounded-card border border-line bg-soft/60 p-5">
                <p className="font-heading text-sm font-semibold text-navy">Working hours</p>
                <p className="mt-1 text-sm text-slate">{hours}</p>
              </div>
            ) : null}

            <p className="mt-10 text-sm leading-relaxed text-slate">
              By submitting this form, you agree that BEACON may store your information and contact you back about your enquiry. We donâ€™t publish or sell your details.
            </p>
          </div>

          <div className="rounded-panel border border-line bg-white p-6 shadow-card sm:p-8">
            <h2 className="font-heading text-2xl font-bold text-navy">Send a message</h2>
            <p className="mt-2 text-sm text-slate">Fields marked with <span className="text-red-500">*</span> are required.</p>
            <div className="mt-6">
              <Suspense fallback={<div className="text-sm text-slate">Loading formâ€¦</div>}>
                <ContactForm services={services.map((s) => ({ id: s.id, name: s.name }))} />
              </Suspense>
            </div>
          </div>
        </div>

        <div className="container-page pb-20 sm:pb-24">
          <div className="overflow-hidden rounded-panel border border-line bg-white shadow-card dark:bg-[#101d31]">
            <div className="grid lg:grid-cols-[1.1fr_0.9fr]">
              <div className="relative min-h-[280px] sm:min-h-[380px]">
                <Image
                  src="/images/brand/norrsken-house-kigali.jpg"
                  alt="Norrsken House Kigali, where BEACON is based"
                  fill
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                  priority={false}
                />
              </div>
              <div className="flex flex-col justify-center p-8 sm:p-10">
                <p className="eyebrow">Our location</p>
                <h2 className="mt-3 font-heading text-2xl font-bold text-navy sm:text-3xl">Visit us at Norrsken House Kigali.</h2>
                <p className="mt-4 leading-relaxed text-slate">
                  We’re based at Norrsken House, Kigali — a place for builders, innovators and ambitious ideas.
                </p>
                <p className="mt-4 text-sm font-medium text-navy">{address || 'Norrsken House Kigali, Kigali, Rwanda'}</p>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Norrsken+House+Kigali"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline mt-6 w-fit"
                >
                  Get directions <ArrowUpRight size={16} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

