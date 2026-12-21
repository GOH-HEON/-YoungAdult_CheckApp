import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AttendancePeriodLinks } from "@/components/attendance/attendance-period-links";
import { DepartmentSelect } from "@/components/attendance/department-select";
import { TableSkeleton } from "@/components/ui/content-skeleton";
import { PageTitle } from "@/components/ui/page-title";
import { loadDepartmentHistory, memberDepartmentOnDate } from "@/lib/attendance/department-history";
import { departmentDateForView, includesMeetingTypeYear, meetingTypeYear, resolveAttendancePeriod } from "@/lib/attendance/reporting-period";
import { canWrite, createPageReadClient, requireSession } from "@/lib/auth/session";
import { compareDepartmentName } from "@/lib/utils/department-order";
import { formatDateInputValue } from "@/lib/utils/format";

type AttendanceViewPageProps = {
  searchParams: Promise<{
    meetingTypeId?: string;
    period?: string;
    from?: string;
    to?: string;
    departmentId?: string;
  }>;
};

type MeetingTypeRow = {
  id: number;
  name: string;
};

type MeetingRow = {
  id: string;
  meeting_date: string;
};

type DepartmentRow = {
  id: number;
  name: string;
};

type MemberRow = {
  id: string;
  name: string;
  gender: "형제" | "자매";
  department_id: number | null;
  departments: {
    name: string;
  } | null;
};

type AttendanceRecordRow = {
  meeting_id: string;
  member_id: string;
  status: "정상출석" | "지각" | "결석" | "행사";
  note: string | null;
  members: (MemberRow & { archived_at: string | null }) | null;
};

function compareGenderOrder(a: "형제" | "자매", b: "형제" | "자매") {
  if (a === b) {
    return 0;
  }
  return a === "형제" ? -1 : 1;
}

function subtractDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatDateInputValue(date);
}

function statusClass(status: string | null) {
  if (status === "정상출석") return "bg-emerald-100 text-emerald-700";
  if (status === "지각") return "bg-amber-100 text-amber-700";
  if (status === "행사") return "bg-blue-100 text-blue-700";
  if (status === "결석") return "bg-rose-100 text-rose-700";
  return "bg-slate-100 text-slate-600";
}

export default async function AttendanceViewPage({ searchParams }: AttendanceViewPageProps) {
  const params = await searchParams;
  const session = await requireSession();
  const { appUser } = session;
  const supabase = createPageReadClient(appUser, session.supabase);
  const canManage = canWrite(appUser);

  const { selectedKey: selectedPeriodKey, period, fromDate, toDate } = resolveAttendancePeriod({
    periodKey: params.period,
    from: params.from,
    to: params.to,
    defaultFrom: subtractDays(28),
    defaultTo: formatDateInputValue(),
  });

  const { data: meetingTypes } = await supabase
    .from("meeting_types")
    .select("id, name")
    .order("name")
    .returns<MeetingTypeRow[]>();

  const unclassifiedTypeIds = (meetingTypes ?? [])
    .filter((meetingType) => !meetingTypeYear(meetingType.name))
    .map((meetingType) => meetingType.id);
  const { data: unclassifiedMeetings } = unclassifiedTypeIds.length
    ? await supabase.from("meetings").select("meeting_type_id")
        .in("meeting_type_id", unclassifiedTypeIds)
        .gte("meeting_date", fromDate)
        .lte("meeting_date", toDate)
    : { data: [] };
  const historicalTypeIds = new Set((unclassifiedMeetings ?? []).map((meeting) => meeting.meeting_type_id));
  const availableMeetingTypes = (meetingTypes ?? []).filter((meetingType) => {
    const year = meetingTypeYear(meetingType.name);
    return year ? includesMeetingTypeYear(year, fromDate, toDate) : historicalTypeIds.has(meetingType.id);
  });
  const requestedMeetingType = availableMeetingTypes.find((meetingType) => meetingType.id === Number(params.meetingTypeId));
  const preferredMeetingType = availableMeetingTypes.find((meetingType) => /^(?:\d{4}(?:년)?\s+)?청년회 모임$/.test(meetingType.name));
  const selectedMeetingTypeId = (requestedMeetingType ?? preferredMeetingType ?? availableMeetingTypes[0])?.id ?? 0;
  const selectedDepartmentId = Number.parseInt(params.departmentId ?? "", 10);

  const data = loadAttendanceViewData(supabase, fromDate, toDate, selectedMeetingTypeId, selectedDepartmentId);
  const filterKey = JSON.stringify([fromDate, toDate, selectedMeetingTypeId, selectedDepartmentId]);

  return (
    <div className="space-y-6">
      <PageTitle
        title="출석 조회"
        description="날짜별 출석 상태를 조회합니다. 2026년 12월 20일부터는 새 부서 기준으로 표시합니다."
      />

      <AttendancePeriodLinks
        href="/attendance/view"
        periodParameter="period"
        selectedKey={selectedPeriodKey}
        label="출석 조회 연도"
        params={selectedMeetingTypeId ? { meetingTypeId: String(selectedMeetingTypeId) } : {}}
      />

      <Form action="/attendance/view" scroll={false} key={selectedPeriodKey} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
        <input type="hidden" name="period" value={selectedPeriodKey} />
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">모임 종류</span>
          <select
            name="meetingTypeId"
            defaultValue={selectedMeetingTypeId ? String(selectedMeetingTypeId) : ""}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            {availableMeetingTypes.length === 0 ? <option value="">해당 기간의 모임 종류가 없습니다.</option> : null}
            {availableMeetingTypes.map((meetingType) => (
              <option key={meetingType.id} value={meetingType.id}>
                {meetingType.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">시작일</span>
          <input
            name="from"
            type="date"
            defaultValue={fromDate}
            min={period?.from}
            max={toDate}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">종료일</span>
          <input
            name="to"
            type="date"
            defaultValue={toDate}
            min={fromDate}
            max={period?.to}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <Suspense
          key={filterKey}
          fallback={<DepartmentSelect name="departmentId" selectedId={selectedDepartmentId} />}
        >
          <AttendanceDepartments data={data} selectedDepartmentId={selectedDepartmentId} />
        </Suspense>

        <div className="flex items-end">
          <button type="submit" className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
            조회
          </button>
        </div>
      </Form>

      <Suspense key={filterKey} fallback={<TableSkeleton label="출석 기록을 불러오는 중입니다." />}>
        <AttendanceResults data={data} canManage={canManage} selectedMeetingTypeId={selectedMeetingTypeId} />
      </Suspense>
    </div>
  );
}

async function loadAttendanceViewData(
  supabase: ReturnType<typeof createPageReadClient>,
  fromDate: string,
  toDate: string,
  selectedMeetingTypeId: number,
  selectedDepartmentId: number,
) {
  const hasMeetingFilter = Boolean(selectedMeetingTypeId && fromDate && toDate);
  const [{ data: departments }, departmentHistory, { data: meetingData }, { data: memberData }] = await Promise.all([
    supabase.from("departments").select("id, name"),
    loadDepartmentHistory(supabase, departmentDateForView(fromDate)),
    hasMeetingFilter
      ? supabase
          .from("meetings")
          .select("id, meeting_date")
          .eq("meeting_type_id", selectedMeetingTypeId)
          .gte("meeting_date", fromDate)
          .lte("meeting_date", toDate)
          .order("meeting_date", { ascending: true })
      : { data: [] },
    hasMeetingFilter
      ? supabase
          .from("members")
          .select("id, name, gender, department_id, departments(name)")
          .eq("is_active", true)
          .order("name")
      : { data: [] },
  ]);

  const meetings = (meetingData as MeetingRow[] | null) ?? [];
  const members = (memberData as MemberRow[] | null) ?? [];
  const recordChunks = await Promise.all(
    meetings.map((meeting) =>
      supabase
        .from("attendance_records")
        .select("meeting_id, member_id, status, note, members(id, name, gender, department_id, archived_at, departments(name))")
        .eq("meeting_id", meeting.id),
    ),
  );
  const records = recordChunks.flatMap((chunk) => (chunk.data as AttendanceRecordRow[] | null) ?? []);

  const statusMap = new Map<string, { status: string; note: string | null }>();
  const membersById = new Map(members.map((member) => [member.id, member]));
  const meetingDatesById = new Map(meetings.map((meeting) => [meeting.id, meeting.meeting_date]));
  const archivedAttendanceDates = new Map<string, Set<string>>();

  records.forEach((record) => {
    statusMap.set(`${record.member_id}||${record.meeting_id}`, {
      status: record.status,
      note: record.note,
    });

    const date = meetingDatesById.get(record.meeting_id);
    if (record.members?.archived_at && date) {
      membersById.set(record.member_id, record.members);
      const dates = archivedAttendanceDates.get(record.member_id) ?? new Set<string>();
      dates.add(date);
      archivedAttendanceDates.set(record.member_id, dates);
    }
  });

  const rosterDates = meetings.length > 0 ? [...new Set(meetings.map((meeting) => meeting.meeting_date))] : [toDate];
  const rosterRows = [...membersById.values()].flatMap((member) => {
    const byDepartment = new Map<number | null, { member: MemberRow; dates: Set<string> }>();

    for (const date of archivedAttendanceDates.get(member.id) ?? rosterDates) {
      const datedMember = memberDepartmentOnDate(member, departmentDateForView(date), departmentHistory);
      const row = byDepartment.get(datedMember.department_id) ?? { member: datedMember, dates: new Set<string>() };
      row.dates.add(date);
      byDepartment.set(datedMember.department_id, row);
    }

    return [...byDepartment.values()];
  });

  const rosterDepartmentIds = new Set(rosterRows.map(({ member }) => member.department_id));
  const sortedDepartments = ((departments as DepartmentRow[] | null) ?? [])
    .filter((department) => rosterDepartmentIds.has(department.id) || department.id === selectedDepartmentId)
    .sort((a, b) => compareDepartmentName(a.name, b.name));

  const filteredSortedRows = rosterRows
    .filter(({ member }) => Number.isNaN(selectedDepartmentId) || member.department_id === selectedDepartmentId)
    .sort(({ member: a }, { member: b }) => {
      const depDiff = compareDepartmentName(a.departments?.name ?? null, b.departments?.name ?? null);
      if (depDiff !== 0) {
        return depDiff;
      }

      const genderDiff = compareGenderOrder(a.gender, b.gender);
      if (genderDiff !== 0) {
        return genderDiff;
      }

      return a.name.localeCompare(b.name, "ko");
    });

  return { meetings, statusMap, sortedDepartments, filteredSortedRows };
}

async function AttendanceDepartments({
  data,
  selectedDepartmentId,
}: {
  data: ReturnType<typeof loadAttendanceViewData>;
  selectedDepartmentId: number;
}) {
  const { sortedDepartments } = await data;
  return <DepartmentSelect name="departmentId" selectedId={selectedDepartmentId} departments={sortedDepartments} />;
}

async function AttendanceResults({
  data,
  canManage,
  selectedMeetingTypeId,
}: {
  data: ReturnType<typeof loadAttendanceViewData>;
  canManage: boolean;
  selectedMeetingTypeId: number;
}) {
  const { meetings, statusMap, filteredSortedRows } = await data;
  return (
    <div className="space-y-6">
      {meetings.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          해당 기간/모임 종류의 모임 데이터가 없습니다.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-100 text-left text-slate-700">
              <tr>
                <th className="px-3 py-2">이름</th>
                <th className="px-3 py-2">성별</th>
                <th className="px-3 py-2">소속부서</th>
                {meetings.map((meeting) => (
                  <th key={meeting.id} className="px-3 py-2 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <span>{meeting.meeting_date}</span>
                      {canManage ? (
                        <Link
                          href={`/attendance/check?meetingTypeId=${selectedMeetingTypeId}&meetingDate=${meeting.meeting_date}`}
                          className="text-xs font-medium text-blue-700 underline"
                        >
                          수정/삭제
                        </Link>
                      ) : null}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredSortedRows.map(({ member, dates }) => (
                <tr key={`${member.id}-${member.department_id}`}>
                  <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">{member.name}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{member.gender}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{member.departments?.name ?? "-"}</td>
                  {meetings.map((meeting) => {
                    if (!dates.has(meeting.meeting_date)) {
                      return <td key={meeting.id} className="px-3 py-2 text-slate-400">—</td>;
                    }

                    const item = statusMap.get(`${member.id}||${meeting.id}`);
                    const status = item?.status ?? null;
                    return (
                      <td key={`${member.id}-${meeting.id}`} className="px-3 py-2 whitespace-nowrap">
                        <span
                          title={item?.note ?? undefined}
                          className={["inline-flex rounded-full px-2 py-1 text-xs font-semibold", statusClass(status)].join(" ")}
                        >
                          {status ?? "미기록"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filteredSortedRows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          조건에 맞는 형제/자매 명단이 없습니다.
        </p>
      ) : null}
    </div>
  );
}
