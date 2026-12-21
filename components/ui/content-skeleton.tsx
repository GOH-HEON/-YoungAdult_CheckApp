export function TableSkeleton({
  label,
  columns = 5,
  rows = 5,
}: {
  label: string;
  columns?: number;
  rows?: number;
}) {
  const cells = Array.from({ length: columns }, (_, index) => index);
  const columnStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

  return (
    <div role="status" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="divide-y divide-slate-100 motion-safe:animate-pulse">
        <div className="grid gap-3 bg-slate-50 px-4 py-3" style={columnStyle}>
          {cells.map((cell) => <div key={cell} className="h-3 w-3/4 rounded bg-slate-200" />)}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid gap-3 px-4 py-3" style={columnStyle}>
            {cells.map((cell) => <div key={cell} className="h-3 w-2/3 rounded bg-slate-100" />)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartsSkeleton({ label }: { label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="grid gap-4 motion-safe:animate-pulse xl:grid-cols-2">
        {[0, 1].map((chart) => (
          <div key={chart} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-5 w-32 rounded bg-slate-200" />
            <div className="mt-4 h-72 rounded-lg bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
