export default function Loading() {
  return (
    <div role="status" className="mx-auto flex w-full max-w-[1440px] flex-col gap-10">
      <span className="sr-only">화면을 불러오는 중입니다.</span>
      <section aria-hidden="true" className="space-y-2">
        <div className="h-10 w-48 motion-safe:animate-pulse rounded-2xl bg-slate-200/80" />
        <div className="h-5 w-full max-w-2xl motion-safe:animate-pulse rounded-2xl bg-slate-100" />
      </section>

      <section aria-hidden="true" className="grid gap-6 md:grid-cols-3">
        <div className="h-[138px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
        <div className="h-[138px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
        <div className="h-[138px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
      </section>

      <section aria-hidden="true" className="space-y-4">
        <div className="h-7 w-36 motion-safe:animate-pulse rounded-2xl bg-slate-200/80" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-[168px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
          <div className="h-[168px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
          <div className="h-[168px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
          <div className="h-[168px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
        </div>
      </section>

      <section aria-hidden="true" className="grid gap-6 lg:grid-cols-2">
        <div className="h-[330px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
        <div className="h-[330px] motion-safe:animate-pulse rounded-2xl border border-slate-100 bg-white" />
      </section>
    </div>
  );
}
