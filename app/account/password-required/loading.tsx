export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8" role="status">
      <span className="sr-only">비밀번호 변경 화면을 불러오는 중입니다.</span>
      <section aria-hidden="true" className="w-full max-w-md space-y-4 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-4 w-full max-w-xs rounded bg-slate-100" />
        </div>
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {[0, 1, 2].map((field) => (
            <div className="space-y-2" key={field}>
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="h-9 rounded-xl bg-slate-100" />
            </div>
          ))}
          <div className="ml-auto h-9 w-24 rounded-xl bg-slate-200" />
        </div>
      </section>
    </main>
  );
}
