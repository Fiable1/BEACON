import { cn } from '@/lib/cn';

export function PageHero({
  eyebrow,
  title,
  description,
  align = 'left',
  children,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('border-b border-line bg-gradient-to-b from-soft to-white', className)}>
      <div className={cn('container-page py-16 sm:py-20', align === 'center' && 'text-center')}>
        <div className={cn('max-w-3xl', align === 'center' && 'mx-auto')}>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 className="mt-4 font-heading text-[clamp(2.2rem,5.5vw,3.8rem)] font-extrabold leading-[1.08] tracking-[-0.02em] text-navy">
            {title}
          </h1>
          {description ? <p className="lead mt-5">{description}</p> : null}
          {children}
        </div>
      </div>
    </section>
  );
}
