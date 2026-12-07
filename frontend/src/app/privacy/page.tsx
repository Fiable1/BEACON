import { PageHero } from '@/components/site/PageHero';
import { getPage, getSettings, setting } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('privacy');
  return buildMetadata({
    title: page?.seo?.title || page?.heroTitle || 'Privacy Policy',
    description: page?.seo?.description || 'How BEACON Tech Rwanda handles personal information.',
    path: '/privacy',
    noIndex: page?.seo?.noIndex ?? false,
  });
}

export default async function PrivacyPage() {
  const [page, settings] = await Promise.all([getPage('privacy'), getSettings()]);
  const org = setting(settings, 'organization.name', 'BEACON Tech Rwanda');
  const email = setting(settings, 'contact.email');

  return (
    <>
      <PageHero
        eyebrow="Legal"
        title={page?.heroTitle || 'Privacy Policy'}
        description={page?.heroSubtitle || `How ${org} collects and handles information when you use this website.`}
      />
      <section className="container-page py-16 sm:py-20">
        <div className="prose-site mx-auto max-w-3xl">
          {page?.body ? (
            page.body.split(/\n{2,}/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)
          ) : (
            <>
              <p>
                {org} respects your privacy. This page explains the basics of how we handle personal information
                submitted through this website.
              </p>
              <h2>Information you provide</h2>
              <p>
                When you submit a contact form or job application, we collect the information you choose to provide,
                such as your name, email address, phone number, company, and message or CV. We use this information
                only to respond to your enquiry or evaluate your application.
              </p>
              <h2>Storage and security</h2>
              <p>
                Submissions are stored securely and accessed only by authorised BEACON staff who need them to respond.
                We do not sell your personal information.
              </p>
              <h2>Cookies and analytics</h2>
              <p>
                This website may use essential cookies and privacy-conscious analytics to understand site usage and
                improve the experience. Where required, we will ask for your consent before enabling non-essential tracking.
              </p>
              <h2>Your choices</h2>
              <p>
                You can ask us to access, correct, or delete personal information you have submitted by contacting us
                {email ? (
                  <> at <a href={`mailto:${email}`}>{email}</a>.</>
                ) : (
                  <> through our contact page.</>
                )}
              </p>
              <p className="text-sm text-slate">
                This policy is a general summary and may be updated when BEACON publishes its final legal terms.
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
