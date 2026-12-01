import type { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-line bg-soft/60 px-6 py-16 text-center">
      {icon ? <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-white text-blue">{icon}</div> : null}
      <h3 className="font-heading text-xl font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate">{description}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}
