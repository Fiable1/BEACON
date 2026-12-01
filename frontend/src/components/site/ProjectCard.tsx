import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import type { Project } from '@/lib/types';

export function ProjectCard({ project, priority = false }: { project: Project; priority?: boolean }) {
  return (
    <article className="group relative overflow-hidden rounded-panel border border-line bg-white transition duration-300 hover:-translate-y-1 hover:shadow-card">
      <div className="relative aspect-[16/10] overflow-hidden bg-soft">
        {project.coverImage?.url ? (
          <Image
            src={project.coverImage.url}
            alt={project.coverImage.alt || project.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
            priority={priority}
          />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-br from-navy to-[#1e3a5f]">
            <span className="font-heading text-2xl font-bold text-white/85">{project.title.slice(0, 2).toUpperCase()}</span>
          </div>
        )}
      </div>
      <div className="p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate">
          {project.category ? <span className="text-blue">{project.category.name}</span> : null}
          {project.year ? <span>· {project.year}</span> : null}
        </div>
        <h3 className="mt-2 font-heading text-lg font-bold leading-snug">
          <Link href={`/projects/${project.slug}`} className="after:absolute after:inset-0">
            {project.title}
          </Link>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate">{project.summary}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 font-heading text-sm font-semibold text-blue">
          View project <ArrowUpRight size={15} />
        </span>
      </div>
    </article>
  );
}
