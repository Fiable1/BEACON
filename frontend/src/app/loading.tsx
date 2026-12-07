export default function Loading() {
  return (
    <>
      <div className="page-loading-bar" aria-hidden="true" />
      <section className="border-b border-line bg-gradient-to-b from-soft to-white">
        <div className="container-page py-16 sm:py-20">
          <div className="max-w-3xl space-y-4">
            <div className="skeleton h-4 w-28" />
            <div className="skeleton h-12 w-3/4" />
            <div className="skeleton h-12 w-2/3" />
            <div className="skeleton mt-2 h-5 w-full max-w-xl" />
            <div className="skeleton h-5 w-5/6 max-w-lg" />
            <div className="mt-6 flex gap-3">
              <div className="skeleton h-12 w-36 rounded-full" />
              <div className="skeleton h-12 w-36 rounded-full" />
            </div>
          </div>
        </div>
      </section>
      <section className="container-page py-20 sm:py-24">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card">
              <div className="skeleton h-11 w-11 rounded-xl" />
              <div className="skeleton mt-5 h-6 w-2/3" />
              <div className="skeleton mt-3 h-4 w-full" />
              <div className="skeleton mt-2 h-4 w-5/6" />
              <div className="skeleton mt-2 h-4 w-4/6" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
