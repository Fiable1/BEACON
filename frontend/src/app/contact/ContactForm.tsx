'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

type ServiceOption = { id: string; name: string };
type Status = { kind: 'idle' | 'submitting' | 'success' | 'error'; message?: string; reference?: string };

const TIMELINES = [
  { value: 'asap', label: 'As soon as possible' },
  { value: 'within-a-month', label: 'Within a month' },
  { value: 'exploring', label: 'Just exploring' },
] as const;

export function ContactForm({ services }: { services: ServiceOption[] }) {
  const searchParams = useSearchParams();
  const preselected = searchParams.get('service') || '';
  const initialService = useMemo(() => {
    if (!preselected) return '';
    const match = services.find((s) => s.name.toLowerCase() === preselected.toLowerCase());
    return match ? match.id : '';
  }, [preselected, services]);

  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [serviceId, setServiceId] = useState(initialService);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);

    const payload = {
      firstName: String(fd.get('firstName') || '').trim(),
      lastName: String(fd.get('lastName') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      phone: String(fd.get('phone') || '').trim() || undefined,
      company: String(fd.get('company') || '').trim() || undefined,
      serviceId: serviceId || undefined,
      serviceLabel: !serviceId ? (String(fd.get('serviceLabel') || '').trim() || undefined) : undefined,
      timeline: (String(fd.get('timeline') || '').trim() || undefined) as 'asap' | 'within-a-month' | 'exploring' | undefined,
      message: String(fd.get('message') || '').trim(),
      consent: fd.get('consent') === 'on',
      website: String(fd.get('website') || ''), // honeypot
    };

    setStatus({ kind: 'submitting' });
    try {
      const res = await fetch('/api/public/contact/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        const msg = Array.isArray(data?.message) ? data.message.join(' ') : data?.message;
        throw new Error(msg || 'Your message could not be sent. Please try again.');
      }
      form.reset();
      setServiceId('');
      setStatus({
        kind: 'success',
        message: 'Your message has been received. We’ll get back to you as soon as we can.',
        reference: data?.data?.reference,
      });
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong. Please try again.' });
    }
  }

  if (status.kind === 'success') {
    return (
      <div className="rounded-xl border border-green-dark/20 bg-green/10 p-6">
        <p className="font-heading text-lg font-semibold text-navy">Message sent.</p>
        <p className="mt-2 text-sm leading-relaxed text-slate">{status.message}</p>
        {status.reference ? <p className="mt-3 text-xs text-slate">Reference: {status.reference}</p> : null}
        <button
          type="button"
          className="btn btn-outline btn-sm mt-5"
          onClick={() => setStatus({ kind: 'idle' })}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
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
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="email">Email <span className="text-red-500">*</span></label>
          <input className="field" id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
        </div>
        <div>
          <label className="field-label" htmlFor="phone">Phone</label>
          <input className="field" id="phone" name="phone" maxLength={40} autoComplete="tel" />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="company">Company / organisation</label>
        <input className="field" id="company" name="company" maxLength={160} autoComplete="organization" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="serviceId">Service needed</label>
          <select
            className="field"
            id="serviceId"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
          >
            <option value="">Select a service (optional)</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
            <option value="">Other / not sure</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="timeline">Timeline</label>
          <select className="field" id="timeline" name="timeline" defaultValue="">
            <option value="">Select a timeline (optional)</option>
            {TIMELINES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>
      {!serviceId ? (
        <div>
          <label className="field-label" htmlFor="serviceLabel">What do you need help with?</label>
          <input className="field" id="serviceLabel" name="serviceLabel" maxLength={120} placeholder="e.g. A new website, mobile app, AI integration..." defaultValue={initialService ? '' : preselected} />
        </div>
      ) : null}
      <div>
        <label className="field-label" htmlFor="message">Message <span className="text-red-500">*</span></label>
        <textarea
          className="field min-h-[160px] resize-y"
          id="message"
          name="message"
          required
          minLength={20}
          maxLength={5000}
          placeholder="Tell us about your project, goals, and any useful context..."
        />
        <p className="hint">Minimum 20 characters.</p>
      </div>

      {/* Honeypot */}
      <div className="absolute -left-[9999px] top-auto h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-sm text-slate">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 rounded border-line text-blue focus:ring-blue" />
        <span>I agree to BEACON storing this information and contacting me about my enquiry. <span className="text-red-500">*</span></span>
      </label>

      {status.kind === 'error' ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {status.message}
        </div>
      ) : null}

      <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={status.kind === 'submitting'}>
        {status.kind === 'submitting' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
