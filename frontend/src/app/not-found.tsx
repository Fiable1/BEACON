import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="container-page py-24 sm:py-32">
      <div className="mx-auto max-w-xl text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-heading text-4xl font-extrabold text-navy sm:text-5xl">This page could not be found.</h1>
        <p className="mt-5 text-lg leading-relaxed text-slate">
          The page you’re looking for may have been moved, removed, or never existed.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">Go home</Link>
          <Link href="/contact" className="btn btn-outline">Contact us</Link>
        </div>
      </div>
    </section>
  );
}
