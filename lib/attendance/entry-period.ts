import type { SupabaseClient } from "@supabase/supabase-js";

import { meetingTypeYear, NEW_DEPARTMENT_CHECK_START } from "@/lib/attendance/reporting-period";
import { isDateInputValue } from "@/lib/utils/date-range";

export const ATTENDANCE_ENTRY_PERIODS = [
  { key: "2026", label: "2026년 · 이전 부서", from: "2026-01-01", to: "2026-12-25" },
  { key: "2027", label: "2027년 체제 · 새 부서", from: NEW_DEPARTMENT_CHECK_START, to: "2027-12-31" },
] as const;

const meetingDateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function resolveAttendanceEntryDate({
  requestedDate,
  periodKey,
  today = meetingDateFormatter.format(new Date()),
}: {
  requestedDate?: string;
  periodKey?: string;
  today?: string;
}) {
  const parsedDate = isDateInputValue(requestedDate) ? new Date(`${requestedDate}T00:00:00Z`) : null;
  const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === requestedDate
    ? requestedDate
    : undefined;
  const periodFromKey = ATTENDANCE_ENTRY_PERIODS.find((period) => period.key === periodKey);
  let date = validDate ?? today;

  if (!validDate && periodFromKey) {
    if (date < periodFromKey.from) date = periodFromKey.from;
    if (date > periodFromKey.to) date = periodFromKey.to;
  }

  const datePeriod = ATTENDANCE_ENTRY_PERIODS.find((period) => date >= period.from && date <= period.to);

  return {
    date,
    period: periodKey === "custom" ? undefined : datePeriod,
    selectedKey: periodKey === "custom" ? "custom" : (datePeriod?.key ?? "custom"),
    meetingYear: datePeriod?.key ?? date.slice(0, 4),
    from: datePeriod?.from ?? `${date.slice(0, 4)}-01-01`,
    to: datePeriod?.to ?? `${date.slice(0, 4)}-12-31`,
  };
}

type MeetingType = { id: number; name: string; is_active: boolean };

export async function loadEntryMeetingTypes(
  supabase: SupabaseClient,
  { meetingYear, from, to }: Pick<ReturnType<typeof resolveAttendanceEntryDate>, "meetingYear" | "from" | "to">,
) {
  const { data, error } = await supabase
    .from("meeting_types")
    .select("id, name, is_active")
    .order("name")
    .returns<MeetingType[]>();
  if (error) {
    throw new Error("모임 종류를 불러오지 못했습니다.", { cause: error });
  }

  const matching = data.filter((meetingType) => {
    const year = meetingTypeYear(meetingType.name);
    return !year || year === meetingYear;
  });
  const inactiveIds = matching.filter((meetingType) => !meetingType.is_active).map((meetingType) => meetingType.id);
  const historicalIds = new Set<number>();
  if (inactiveIds.length > 0) {
    const { data: meetings, error: historyError } = await supabase
      .from("meetings")
      .select("meeting_type_id")
      .in("meeting_type_id", inactiveIds)
      .gte("meeting_date", from)
      .lte("meeting_date", to);

    if (historyError) {
      throw new Error("이전 모임 종류를 확인하지 못했습니다.", { cause: historyError });
    }
    meetings.forEach((meeting) => historicalIds.add(meeting.meeting_type_id));
  }

  return matching.filter((meetingType) => meetingType.is_active || historicalIds.has(meetingType.id));
}

export function selectEntryMeetingType(meetingTypes: MeetingType[], requestedId: string | undefined) {
  if (requestedId !== undefined) {
    return meetingTypes.find((type) => type.id === Number(requestedId));
  }

  return meetingTypes.find((type) => /^(?:\d{4}(?:년)?\s+)?청년회 모임$/.test(type.name))
    ?? meetingTypes[0];
}
