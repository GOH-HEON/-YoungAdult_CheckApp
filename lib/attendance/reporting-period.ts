import { normalizeDateRange } from "@/lib/utils/date-range";

const NEW_DEPARTMENT_VIEW_START = "2026-12-20";
export const NEW_DEPARTMENT_CHECK_START = "2026-12-26";

export const ATTENDANCE_PERIODS = [
  { key: "2026", label: "2026년 · 이전 부서", from: "2026-01-01", to: "2026-12-19" },
  { key: "2027", label: "2027년 체제 · 새 부서", from: NEW_DEPARTMENT_VIEW_START, to: "2027-12-31" },
] as const;

function clampPeriodDate(date: string, period: { from: string; to: string } | undefined) {
  if (!period) return date;
  if (date < period.from) return period.from;
  if (date > period.to) return period.to;
  return date;
}

export function resolveAttendancePeriod({
  periodKey,
  from,
  to,
  defaultFrom,
  defaultTo,
}: {
  periodKey?: string;
  from?: string;
  to?: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const key = periodKey ?? (from || to ? "custom" : "2027");
  const period = ATTENDANCE_PERIODS.find((item) => item.key === key);
  const range = normalizeDateRange({
    fromCandidate: from,
    toCandidate: to,
    defaultFrom: period?.from ?? defaultFrom,
    defaultTo: period?.to ?? defaultTo,
  });

  return {
    selectedKey: period?.key ?? "custom",
    period,
    fromDate: clampPeriodDate(range.from, period),
    toDate: clampPeriodDate(range.to, period),
  };
}

export function departmentDateForView(meetingDate: string) {
  if (meetingDate >= NEW_DEPARTMENT_VIEW_START && meetingDate < NEW_DEPARTMENT_CHECK_START) {
    return NEW_DEPARTMENT_CHECK_START;
  }

  return meetingDate;
}

function attendanceYearOnDate(date: string) {
  if (date >= ATTENDANCE_PERIODS[1].from && date <= ATTENDANCE_PERIODS[1].to) {
    return "2027";
  }

  return date.slice(0, 4);
}

export function meetingTypeYear(name: string) {
  return name.trim().match(/^(\d{4})(?:년)?(?:\s|$)/)?.[1];
}

export function includesMeetingTypeYear(year: string, fromDate: string, toDate: string) {
  return year >= attendanceYearOnDate(fromDate) && year <= attendanceYearOnDate(toDate);
}
