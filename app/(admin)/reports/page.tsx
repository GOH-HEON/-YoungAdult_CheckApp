import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AttendancePeriodLinks } from "@/components/attendance/attendance-period-links";
import { DepartmentSelect } from "@/components/attendance/department-select";
import { AttendanceReportCharts } from "@/components/reports/attendance-report-charts";
import { ChartsSkeleton, TableSkeleton } from "@/components/ui/content-skeleton";
import { PageTitle } from "@/components/ui/page-title";
import { loadDepartmentHistory, memberDepartmentOnDate } from "@/lib/attendance/department-history";
import { departmentDateForView, includesMeetingTypeYear, meetingTypeYear, resolveAttendancePeriod } from "@/lib/attendance/reporting-period";
import { createPageReadClient, requireSession } from "@/lib/auth/session";
import { loadAttendanceData } from "@/lib/reports/attendance-data";
import { compareDepartmentName } from "@/lib/utils/department-order";
import { normalizeDateRange } from "@/lib/utils/date-range";
import {
  buildAbsenceSummary,
  buildDateSeries,
  buildMeetingTypeSeries,
} from "@/lib/reports/attendance-stats";
import { formatDateInputValue } from "@/lib/utils/format";

type ReportsPageProps = {
  searchParams: Promise<{
    from?: string;
    to?: string;
    summaryFrom?: string;
    summaryTo?: string;
    summaryPeriod?: string;
    summaryDepartmentId?: string;
    meetingTypeId?: string;
    recentN?: string;
  }>;
};

type MeetingTypeRow = {
  id: number;
  name: string;
};

type DepartmentRow = {
  id: number;
  name: string;
};

type ActiveMemberRow = {
  id: string;
  gender: "형제" | "자매";
  department_id: number | null;
  departments: {
    name: string;
  } | null;
};

type AbsenceRecordRow = {
  member_id: string;
  members: {
    name: string;
  } | null;
};

type GroupSummary = {
  date?: string;
  groupName: string;
  memberCount: number;
  totalSlots: number;
  정상출석: number;
  지각: number;
  결석: number;
  행사: number;
  미기록: number;
  attendanceRate: number;
};

function subtractDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatDateInputValue(date);
}

function createEmptySummary(groupName: string, memberCount: number, meetingCount: number): GroupSummary {
  return {
    groupName,
    memberCount,
    totalSlots: memberCount * meetingCount,
    정상출석: 0,
    지각: 0,
    결석: 0,
    행사: 0,
    미기록: 0,
    attendanceRate: 0,
  };
}

function finalizeSummary(summary: GroupSummary) {
  const recordedCount = summary.정상출석 + summary.지각 + summary.결석 + summary.행사;
  const 미기록 = Math.max(summary.totalSlots - recordedCount, 0);
  const attendanceBase = summary.totalSlots || 1;
  const attendanceRate = Number(
    (((summary.정상출석 + summary.지각 + summary.행사) / attendanceBase) * 100).toFixed(2),
  );

  return {
    ...summary,
    미기록,
    attendanceRate,
  };
}

function getAttendanceTotal(summary: GroupSummary) {
  return summary.정상출석 + summary.지각 + summary.행사;
}

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const params = await searchParams;
  const { from: fromDate, to: toDate } = normalizeDateRange({
    fromCandidate: params.from,
    toCandidate: params.to,
    defaultFrom: subtractDays(60),
    defaultTo: formatDateInputValue(),
  });
  const { selectedKey: summaryPeriodKey, period: summaryPeriod, fromDate: summaryFromDate, toDate: summaryToDate } = resolveAttendancePeriod({
    periodKey: params.summaryPeriod,
    from: params.summaryFrom,
    to: params.summaryTo,
    defaultFrom: fromDate,
    defaultTo: toDate,
  });
  const selectedSummaryDepartmentId = Number.parseInt(params.summaryDepartmentId ?? "", 10);
  const selectedMeetingTypeId = Number(params.meetingTypeId ?? 0);
  const recentN = Number.parseInt(params.recentN ?? "6", 10) || 6;

  const session = await requireSession();
  const supabase = createPageReadClient(session.appUser, session.supabase);

  const { data: meetingTypes } = await supabase.from("meeting_types").select("id, name").order("name").returns<MeetingTypeRow[]>();

  const selectedMeetingType = meetingTypes?.find((meetingType) => meetingType.id === selectedMeetingTypeId);
  const selectedMeetingTypeYear = selectedMeetingType && meetingTypeYear(selectedMeetingType.name);
  const filterSummaryByMeetingType = Boolean(selectedMeetingType && (
    !selectedMeetingTypeYear || includesMeetingTypeYear(selectedMeetingTypeYear, summaryFromDate, summaryToDate)
  ));

  const chartData = loadAttendanceData(supabase, fromDate, toDate, selectedMeetingType?.id).catch(() => null);
  const summaryMeetingTypeId = filterSummaryByMeetingType ? selectedMeetingType?.id : undefined;
  const summaryData = fromDate === summaryFromDate && toDate === summaryToDate && selectedMeetingType?.id === summaryMeetingTypeId
    ? chartData
    : loadAttendanceData(supabase, summaryFromDate, summaryToDate, summaryMeetingTypeId).catch(() => null);
  const summary = loadDepartmentSummary(supabase, summaryData, summaryFromDate, summaryToDate, selectedSummaryDepartmentId);
  const chartKey = JSON.stringify([fromDate, toDate, selectedMeetingType?.id]);
  const summaryKey = JSON.stringify([summaryFromDate, summaryToDate, summaryMeetingTypeId, selectedSummaryDepartmentId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <PageTitle
          title="통계/리포트"
          description="날짜별 출석률, 모임별 출석률, 결석 누적자를 시각화합니다."
        />
        <Link
          href="/reports/score"
          className="inline-flex items-center justify-center rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1d4ed8]"
        >
          출석 점수판 보기
        </Link>
      </div>

      <Form action="/reports" scroll={false} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-5">
        <input type="hidden" name="summaryFrom" value={summaryFromDate} />
        <input type="hidden" name="summaryTo" value={summaryToDate} />
        <input type="hidden" name="summaryPeriod" value={summaryPeriodKey} />
        <input type="hidden" name="summaryDepartmentId" value={!Number.isNaN(selectedSummaryDepartmentId) ? String(selectedSummaryDepartmentId) : ""} />
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">시작일</span>
          <input
            name="from"
            type="date"
            defaultValue={fromDate}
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
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">모임 종류</span>
          <select
            name="meetingTypeId"
            defaultValue={selectedMeetingType ? String(selectedMeetingType.id) : "0"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="0">전체</option>
            {meetingTypes?.map((meetingType) => (
              <option key={meetingType.id} value={meetingType.id}>
                {meetingType.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">결석 집계 최근 N회</span>
          <input
            name="recentN"
            type="number"
            min={1}
            max={20}
            defaultValue={recentN}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <div className="flex items-end">
          <button type="submit" className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
            통계 갱신
          </button>
        </div>
      </Form>

      <Suspense key={chartKey} fallback={<ChartsSkeleton label="출석률 그래프를 불러오는 중입니다." />}>
        <ReportCharts supabase={supabase} data={chartData} />
      </Suspense>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-base font-semibold text-slate-900">부서/형제·자매 현황 기간 필터</h3>
        <AttendancePeriodLinks
          href="/reports"
          periodParameter="summaryPeriod"
          selectedKey={summaryPeriodKey}
          label="부서와 형제·자매 현황 기간"
          params={{ from: fromDate, to: toDate, meetingTypeId: String(selectedMeetingType?.id ?? 0), recentN: String(recentN) }}
        />
        {selectedMeetingType && !filterSummaryByMeetingType ? (
          <p className="text-sm text-slate-500">부서/형제·자매 현황은 선택한 기간의 전체 모임을 집계합니다.</p>
        ) : null}
        <Form action="/reports" scroll={false} key={summaryPeriodKey} className="grid gap-3 md:grid-cols-6">
          <input type="hidden" name="from" value={fromDate} />
          <input type="hidden" name="to" value={toDate} />
          <input type="hidden" name="meetingTypeId" value={String(selectedMeetingType?.id ?? 0)} />
          <input type="hidden" name="recentN" value={String(recentN)} />
          <input type="hidden" name="summaryPeriod" value={summaryPeriodKey} />
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">시작일</span>
            <input
              name="summaryFrom"
              type="date"
              defaultValue={summaryFromDate}
              min={summaryPeriod?.from}
              max={summaryToDate}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">종료일</span>
            <input
              name="summaryTo"
              type="date"
              defaultValue={summaryToDate}
              min={summaryFromDate}
              max={summaryPeriod?.to}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <Suspense
            key={summaryKey}
            fallback={<DepartmentSelect name="summaryDepartmentId" selectedId={selectedSummaryDepartmentId} />}
          >
            <SummaryDepartments data={summary} selectedDepartmentId={selectedSummaryDepartmentId} />
          </Suspense>
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
              현황 기간 적용
            </button>
          </div>
        </Form>
      </section>

      <Suspense
        key={summaryKey}
        fallback={
          <div className="space-y-4">
            <TableSkeleton label="부서별 출석 현황을 불러오는 중입니다." columns={10} />
            <TableSkeleton label="형제·자매별 출석 현황을 불러오는 중입니다." columns={10} />
          </div>
        }
      >
        <ReportAttendanceSummary data={summary} />
      </Suspense>

      <Suspense
        key={JSON.stringify([chartKey, recentN])}
        fallback={<TableSkeleton label="결석 누적자 목록을 불러오는 중입니다." columns={2} />}
      >
        <ReportAbsences supabase={supabase} data={chartData} recentN={recentN} />
      </Suspense>
    </div>
  );
}

type ReportAttendanceData = Promise<Awaited<ReturnType<typeof loadAttendanceData>> | null>;

async function ReportCharts({
  supabase,
  data,
}: {
  supabase: ReturnType<typeof createPageReadClient>;
  data: ReportAttendanceData;
}) {
  const [attendance, { count: totalMembersCount }] = await Promise.all([
    data,
    supabase.from("members").select("id", { count: "exact", head: true }).eq("is_active", true),
  ]);

  if (!attendance) {
    return (
      <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        출석률 통계를 불러오지 못했습니다.
      </p>
    );
  }
  const { meetings: meetingData, records: recordData } = attendance;
  const dateSeries = buildDateSeries(meetingData, recordData, totalMembersCount ?? 0);
  const meetingTypeSeries = buildMeetingTypeSeries(meetingData, recordData, totalMembersCount ?? 0);
  return <AttendanceReportCharts dateSeries={dateSeries} meetingTypeSeries={meetingTypeSeries} />;
}

async function loadDepartmentSummary(
  supabase: ReturnType<typeof createPageReadClient>,
  data: ReportAttendanceData,
  summaryFromDate: string,
  summaryToDate: string,
  selectedSummaryDepartmentId: number,
) {
  const [attendance, { data: activeMembers }, { data: departments }, departmentHistory] = await Promise.all([
    data,
    supabase.from("members").select("id, gender, department_id, departments(name)").eq("is_active", true),
    supabase.from("departments").select("id, name"),
    loadDepartmentHistory(supabase, departmentDateForView(summaryFromDate)),
  ]);
  const { meetings: summaryMeetingRows, records: summaryAttendanceRecords } = attendance ?? { meetings: [], records: [] };
  const memberList = (activeMembers as ActiveMemberRow[] | null) ?? [];
  const memberProfileById = new Map(memberList.map((member) => [member.id, member]));

  const meetingCountByDate = new Map<string, number>();
  const meetingDateById = new Map<string, string>();

  summaryMeetingRows.forEach((meeting) => {
    meetingDateById.set(meeting.id, meeting.meeting_date);
    meetingCountByDate.set(meeting.meeting_date, (meetingCountByDate.get(meeting.meeting_date) ?? 0) + 1);
  });

  const summaryDates = Array.from(meetingCountByDate.keys()).sort((a, b) => (a === b ? 0 : a > b ? -1 : 1));
  const rosterDepartmentIds = new Set<number | null>();
  const departmentSummaryByDate = new Map<string, Map<string, GroupSummary>>();
  const genderSummaryByDate = new Map<string, Map<"형제" | "자매", GroupSummary>>();

  for (const date of summaryDates.length > 0 ? summaryDates : [summaryToDate]) {
    const meetingCount = meetingCountByDate.get(date) ?? 0;
    const departmentCounts = new Map<string, number>();
    const genderCounts = { 형제: 0, 자매: 0 };

    for (const member of memberList) {
      const profile = memberDepartmentOnDate(member, departmentDateForView(date), departmentHistory);
      rosterDepartmentIds.add(profile.department_id);
      if (!Number.isNaN(selectedSummaryDepartmentId) && profile.department_id !== selectedSummaryDepartmentId) {
        continue;
      }

      const departmentName = profile.departments?.name ?? "미지정";
      departmentCounts.set(departmentName, (departmentCounts.get(departmentName) ?? 0) + 1);
      genderCounts[profile.gender] += 1;
    }

    const departmentMap = new Map<string, GroupSummary>();
    departmentCounts.forEach((count, name) => departmentMap.set(name, createEmptySummary(name, count, meetingCount)));
    departmentSummaryByDate.set(date, departmentMap);

    genderSummaryByDate.set(
      date,
      new Map<"형제" | "자매", GroupSummary>([
        ["형제", createEmptySummary("형제", genderCounts.형제, meetingCount)],
        ["자매", createEmptySummary("자매", genderCounts.자매, meetingCount)],
      ]),
    );
  }

  const sortedDepartments = ((departments as DepartmentRow[] | null) ?? [])
    .filter((department) => rosterDepartmentIds.has(department.id) || department.id === selectedSummaryDepartmentId)
    .sort((a, b) => compareDepartmentName(a.name, b.name));

  summaryAttendanceRecords.forEach((record) => {
    const meetingDate = meetingDateById.get(record.meeting_id);
    if (!meetingDate) {
      return;
    }

    const member = memberProfileById.get(record.member_id);
    if (!member) {
      return;
    }
    const profile = memberDepartmentOnDate(member, departmentDateForView(meetingDate), departmentHistory);
    if (!Number.isNaN(selectedSummaryDepartmentId) && profile.department_id !== selectedSummaryDepartmentId) {
      return;
    }

    const departmentSummary = departmentSummaryByDate.get(meetingDate)?.get(profile.departments?.name ?? "미지정");
    if (departmentSummary) {
      departmentSummary[record.status] += 1;
    }

    const genderSummary = genderSummaryByDate.get(meetingDate)?.get(profile.gender);
    if (genderSummary) {
      genderSummary[record.status] += 1;
    }
  });

  const departmentDailySummary = summaryDates.flatMap((date) => {
    const departmentMap = departmentSummaryByDate.get(date);
    if (!departmentMap) {
      return [];
    }

    return Array.from(departmentMap.values())
      .map((item) => finalizeSummary(item))
      .sort((a, b) => compareDepartmentName(a.groupName, b.groupName))
      .map((item) => ({ ...item, date }));
  });

  const genderDailySummary = summaryDates.flatMap((date) => {
    const genderMap = genderSummaryByDate.get(date);
    if (!genderMap) {
      return [];
    }

    return (["형제", "자매"] as const)
      .map((gender) => genderMap.get(gender))
      .filter((item): item is GroupSummary => Boolean(item))
      .map((item) => ({ ...finalizeSummary(item), date }));
  });

  return { sortedDepartments, departmentDailySummary, genderDailySummary, failed: !attendance };
}

async function SummaryDepartments({
  data,
  selectedDepartmentId,
}: {
  data: ReturnType<typeof loadDepartmentSummary>;
  selectedDepartmentId: number;
}) {
  const { sortedDepartments } = await data;
  return <DepartmentSelect name="summaryDepartmentId" selectedId={selectedDepartmentId} departments={sortedDepartments} />;
}

async function ReportAttendanceSummary({ data }: { data: ReturnType<typeof loadDepartmentSummary> }) {
  const { departmentDailySummary, genderDailySummary, failed } = await data;
  return (
    <section className="space-y-4">
      {failed ? (
        <p role="alert" className="text-sm text-rose-700">부서/형제·자매 출석 현황을 불러오지 못했습니다.</p>
      ) : null}
      <article className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-base font-semibold text-slate-900">부서별 출석 현황 (날짜별)</h3>
        <div className="mt-3 max-h-[420px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[980px] divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-100 text-left text-slate-700">
              <tr>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">날짜</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">부서</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">인원</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">정상출석</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">지각</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">결석</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">행사</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">출석 총합</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">미기록</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">출석률</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departmentDailySummary.map((item) => (
                <tr key={`${item.date}-${item.groupName}`}>
                  <td className="px-3 py-2 font-medium text-slate-700">{item.date}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{item.groupName}</td>
                  <td className="px-3 py-2">{item.memberCount}</td>
                  <td className="px-3 py-2">{item.정상출석}</td>
                  <td className="px-3 py-2">{item.지각}</td>
                  <td className="px-3 py-2">{item.결석}</td>
                  <td className="px-3 py-2">{item.행사}</td>
                  <td className="px-3 py-2 font-semibold text-[#2563eb]">{getAttendanceTotal(item)}</td>
                  <td className="px-3 py-2">{item.미기록}</td>
                  <td className="px-3 py-2">{item.attendanceRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {departmentDailySummary.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            조회 기간에 해당하는 출석 데이터가 없습니다.
          </p>
        ) : null}
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-base font-semibold text-slate-900">형제/자매별 출석 현황 (날짜별)</h3>
        <div className="mt-3 max-h-[420px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[980px] divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-100 text-left text-slate-700">
              <tr>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">날짜</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">구분</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">인원</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">정상출석</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">지각</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">결석</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">행사</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">출석 총합</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">미기록</th>
                <th className="sticky top-0 bg-slate-100 px-3 py-2">출석률</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {genderDailySummary.map((item) => (
                <tr key={`${item.date}-${item.groupName}`}>
                  <td className="px-3 py-2 font-medium text-slate-700">{item.date}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{item.groupName}</td>
                  <td className="px-3 py-2">{item.memberCount}</td>
                  <td className="px-3 py-2">{item.정상출석}</td>
                  <td className="px-3 py-2">{item.지각}</td>
                  <td className="px-3 py-2">{item.결석}</td>
                  <td className="px-3 py-2">{item.행사}</td>
                  <td className="px-3 py-2 font-semibold text-[#2563eb]">{getAttendanceTotal(item)}</td>
                  <td className="px-3 py-2">{item.미기록}</td>
                  <td className="px-3 py-2">{item.attendanceRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {genderDailySummary.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            조회 기간에 해당하는 출석 데이터가 없습니다.
          </p>
        ) : null}
      </article>
    </section>
  );
}

async function ReportAbsences({
  supabase,
  data,
  recentN,
}: {
  supabase: ReturnType<typeof createPageReadClient>;
  data: ReportAttendanceData;
  recentN: number;
}) {
  const attendance = await data;
  const meetingData = attendance?.meetings ?? [];
  const absenceChunks = await Promise.all(
    meetingData.slice(-recentN).map((meeting) =>
      supabase
        .from("attendance_records")
        .select("member_id, members(name)")
        .eq("meeting_id", meeting.id)
        .eq("status", "결석")
        .returns<AbsenceRecordRow[]>(),
    ),
  );
  const absenceSummary = buildAbsenceSummary(
    absenceChunks.flatMap(({ data }) => (data ?? []).map((record) => ({
      member_id: record.member_id,
      member_name: record.members?.name ?? "이름 없음",
    }))),
    10,
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-base font-semibold text-slate-900">결석 누적자 목록</h3>
      <p className="mt-1 text-sm text-slate-600">최근 {recentN}회 모임 기준 결석 횟수 집계</p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-100 text-left text-slate-700">
            <tr>
              <th className="px-3 py-2">이름</th>
              <th className="px-3 py-2">결석 횟수</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {absenceSummary.map((item) => (
              <tr key={item.memberId}>
                <td className="px-3 py-2 font-medium text-slate-900">{item.memberName}</td>
                <td className="px-3 py-2">{item.absenceCount}회</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {absenceSummary.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          결석 누적 데이터가 없습니다.
        </p>
      ) : null}
    </section>
  );
}
