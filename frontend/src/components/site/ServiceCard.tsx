import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Service } from '@/lib/types';

export function ServiceCard({ service, index }: { service: Service; index: number }) {
  return (
    <article className="card card-hover group flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-soft font-heading text-sm font-bold text-blue">
          {String(index + 1).padStart(2, '0')}
        </span>
        <ArrowUpRight
          size={18}
          className="text-slate transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue"
        />
      </div>
      <h3 className="mt-5 font-heading text-lg font-bold leading-snug">
        <Link href={`/services/${service.slug}`} className="after:absolute after:inset-0">
          {service.name}
        </Link>
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-slate">{service.summary}</p>
      {service.benefits?.length ? (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {service.benefits.slice(0, 3).map((benefit) => (
            <li key={benefit} className="tag">
              {benefit}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
