import { PageHero } from '@/components/site/PageHero';
import { getPage, getSettings, setting } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const page = await getPage('terms');
  return buildMetadata({
    title: page?.seo?.title || page?.heroTitle || 'Terms of Use',
    description: page?.seo?.description || 'Terms for using the BEACON Tech Rwanda website.',
    path: '/terms',
    noIndex: page?.seo?.noIndex ?? false,
  });
}

export default async function TermsPage() {
  const [page, settings] = await Promise.all([getPage('terms'), getSettings()]);
  const org = setting(settings, 'organization.name', 'BEACON Tech Rwanda');
  const email = setting(settings, 'contact.email');

  return (
    <>
      <PageHero
        eyebrow="Legal"
        title={page?.heroTitle || 'Terms of Use'}
        description={page?.heroSubtitle || `The basic terms for using the ${org} website.`}
      />
      <section className="container-page py-16 sm:py-20">
        <div className="prose-site mx-auto max-w-3xl">
          {page?.body ? (
            page.body.split(/\n{2,}/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)
          ) : (
            <>
              <p>
                By using this website, you agree to use it lawfully and respectfully. The content on this site is
                provided for general information about {org} and its services.
              </p>
              <h2>Website content</h2>
              <p>
                We aim to keep information accurate and up to date, but some content may change over time. Nothing on
                this website constitutes a binding offer unless explicitly stated in a written agreement.
              </p>
              <h2>Intellectual property</h2>
              <p>
                The BEACON name, branding, design, and website content are owned by {org} or used with permission.
                You may not copy or reuse them without written consent.
              </p>
              <h2>Submissions</h2>
              <p>
                When you send us a message or application, you are responsible for ensuring the information you provide
                is accurate and does not violate anyone else’s rights.
              </p>
              <h2>Contact</h2>
              <p>
                Questions about these terms can be sent
                {email ? (
                  <> to <a href={`mailto:${email}`}>{email}</a>.</>
                ) : (
                  <> through our contact page.</>
                )}
              </p>
              <p className="text-sm text-slate">
                These terms are a general summary and may be replaced by BEACON’s final published legal terms.
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
