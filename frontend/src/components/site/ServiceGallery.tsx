'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Service } from '@/lib/types';

interface GalleryService extends Pick<Service, 'id' | 'slug' | 'name' | 'tagline' | 'summary'> {}

const gradients = [
  'linear-gradient(150deg,#0b2a4a,#2563EB)',
  'linear-gradient(150deg,#123024,#2F8F14)',
  'linear-gradient(150deg,#081220,#1e3a5f)',
  'linear-gradient(150deg,#0b2a4a,#2F8F14)',
  'linear-gradient(150deg,#123024,#2563EB)',
  'linear-gradient(150deg,#081220,#2F8F14)',
];

export function ServiceGallery({ services }: { services: GalleryService[] }) {
  const items = useMemo(() => services.slice(0, 6), [services]);
  const [activeId, setActiveId] = useState(items[0]?.id);
  const active = items.find((item) => item.id === activeId) ?? items[0];

  if (!items.length) return null;

  const left = items.slice(0, 3);
  const right = items.slice(3, 6);

  const tile = (item: GalleryService) => {
    const position = items.findIndex((entry) => entry.id === item.id);
    const selected = active?.id === item.id;
    return (
      <button
        key={item.id}
        type="button"
        className="gallery-tile"
        aria-pressed={selected}
        aria-label={`Preview ${item.name}`}
        onClick={() => setActiveId(item.id)}
        style={{
          ['--img' as string]: `url('/images/services/service-${position + 1}.webp')`,
          ['--g' as string]: gradients[position % gradients.length],
          ['--w' as string]: position % 2 === 0 ? 1.15 : 0.85,
          ['--h' as string]: position % 2 === 0 ? '82%' : '70%',
          ['--n' as string]: String(position),
        }}
      >
        <span className="gallery-tile-label">{item.name}</span>
        <span className="gallery-tile-arrow" aria-hidden="true">
          <ArrowRight size={15} className="text-navy" />
        </span>
      </button>
    );
  };

  return (
    <div className="gallery-stage">
      <div className="gallery-side left">{left.map((item) => tile(item))}</div>

      {active ? (
        <div className="gallery-mid">
          <div
            className="gallery-detail-image w-full"
            style={{
              ['--img' as string]: `url('/images/services/service-${items.findIndex((entry) => entry.id === active.id) + 1}.webp')`,
              ['--g' as string]: gradients[Math.max(0, items.findIndex((entry) => entry.id === active.id)) % gradients.length],
            }}
          />
          <div className="mt-5 w-full rounded-panel border border-line bg-white/95 p-6 text-left shadow-card backdrop-blur">
            <p className="eyebrow">{active.tagline || 'Service'}</p>
            <h2 className="mt-2 font-heading text-xl font-bold">{active.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate">{active.summary}</p>
            <Link
              href={`/services/${active.slug}`}
              className="mt-4 inline-flex items-center gap-2 font-heading text-sm font-semibold text-blue"
            >
              Explore this service <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="gallery-side right">{right.map((item) => tile(item))}</div>
    </div>
  );
}
