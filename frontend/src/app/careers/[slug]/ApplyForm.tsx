'use client';

import { useState } from 'react';

type Status = { kind: 'idle' | 'submitting' | 'success' | 'error'; message?: string };

export function ApplyForm({ slug }: { slug: string }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);

    // Normalise consent for multipart (string "true")
    if (fd.get('consent') === 'on') fd.set('consent', 'true');
    else fd.set('consent', 'false');

    setStatus({ kind: 'submitting' });
    try {
      const res = await fetch(`/api/public/careers/${encodeURIComponent(slug)}/apply`, {
        method: 'POST',
        body: fd,
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || payload?.success === false) {
        const msg = Array.isArray(payload?.message) ? payload.message.join(' ') : payload?.message;
        throw new Error(msg || 'Your application could not be submitted. Please try again.');
      }
      form.reset();
      setStatus({
        kind: 'success',
        message:
          (payload?.data?.reference
            ? `Application received (reference: ${payload.data.reference}). `
            : 'Application received. ') + 'We’ll review it and get back to you if there is a fit.',
      });
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong. Please try again.' });
    }
  }

  if (status.kind === 'success') {
    return (
      <div className="rounded-xl border border-green-dark/20 bg-green/10 p-5">
        <p className="font-heading font-semibold text-navy">Thank you for applying.</p>
        <p className="mt-2 text-sm leading-relaxed text-slate">{status.message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" encType="multipart/form-data">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="firstName">First name <span className="text-red-500">*</span></label>
          <input className="field" id="firstName" name="firstName" required maxLength={80} autoComplete="given-name" />
        </div>
        <div>
          <label className="field-label" htmlFor="lastName">Last name <span className="text-red-500">*</span></label>
          <input className="field" id="lastName" name="lastName" required maxLength={80} autoComplete="family-name" />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="email">Email <span className="text-red-500">*</span></label>
        <input className="field" id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="phone">Phone</label>
          <input className="field" id="phone" name="phone" maxLength={40} autoComplete="tel" />
        </div>
        <div>
          <label className="field-label" htmlFor="location">Location</label>
          <input className="field" id="location" name="location" maxLength={160} placeholder="e.g. Kigali, Rwanda" />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="linkedinUrl">LinkedIn profile</label>
        <input className="field" id="linkedinUrl" name="linkedinUrl" type="url" maxLength={500} placeholder="https://..." />
      </div>
      <div>
        <label className="field-label" htmlFor="portfolioUrl">Portfolio / website</label>
        <input className="field" id="portfolioUrl" name="portfolioUrl" type="url" maxLength={500} placeholder="https://..." />
      </div>
      <div>
        <label className="field-label" htmlFor="coverLetter">Cover letter</label>
        <textarea className="field min-h-[140px] resize-y" id="coverLetter" name="coverLetter" maxLength={6000} placeholder="Tell us why you're a good fit..." />
      </div>
      <div>
        <label className="field-label" htmlFor="cv">CV (PDF) <span className="text-red-500">*</span></label>
        <input className="field py-2" id="cv" name="cv" type="file" accept=".pdf,application/pdf" required />
        <p className="hint">PDF format, max 10 MB.</p>
      </div>

      {/* Honeypot */}
      <div className="absolute -left-[9999px] top-auto h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-sm text-slate">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 rounded border-line text-blue focus:ring-blue" />
        <span>I consent to BEACON storing my application and contacting me about this role. <span className="text-red-500">*</span></span>
      </label>

      {status.kind === 'error' ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {status.message}
        </div>
      ) : null}

      <button type="submit" className="btn btn-primary w-full" disabled={status.kind === 'submitting'}>
        {status.kind === 'submitting' ? 'Submitting…' : 'Submit application'}
      </button>
    </form>
  );
}
