import Link from "next/link";

import { ATTENDANCE_PERIODS } from "@/lib/attendance/reporting-period";

export function AttendancePeriodLinks({
  href,
  periodParameter,
  selectedKey,
  label,
  params,
}: {
  href: string;
  periodParameter: string;
  selectedKey: string;
  label: string;
  params: Record<string, string>;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {[...ATTENDANCE_PERIODS, { key: "custom", label: "기간 직접 조회" }].map(({ key, label: periodLabel }) => {
        const search = new URLSearchParams({ ...params, [periodParameter]: key });
        const isSelected = key === selectedKey;

        return (
          <Link
            key={key}
            href={`${href}?${search.toString()}`}
            prefetch={false}
            scroll={false}
            aria-current={isSelected ? "page" : undefined}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
              isSelected
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {periodLabel}
          </Link>
        );
      })}
    </nav>
  );
}
