import Link from "next/link";
import { PageTitle } from "@/components/ui/page-title";
import { AttendanceCheckForm } from "@/components/attendance/attendance-check-form";
import { AttendancePeriodLinks } from "@/components/attendance/attendance-period-links";
import { deleteAttendanceByDateAction } from "@/app/(admin)/attendance/actions";
import { loadDepartmentHistory, memberDepartmentOnDate } from "@/lib/attendance/department-history";
import { ATTENDANCE_ENTRY_PERIODS, loadEntryMeetingTypes, resolveAttendanceEntryDate, selectEntryMeetingType } from "@/lib/attendance/entry-period";
import { meetingTypeYear } from "@/lib/attendance/reporting-period";
import { requireAdminSession } from "@/lib/auth/session";
import { compareDepartmentName } from "@/lib/utils/department-order";

type AttendanceCheckPageProps = {
  searchParams: Promise<{
    meetingTypeId?: string;
    meetingTypeName?: string;
    meetingDate?: string;
    period?: string;
    level?: "ok" | "error";
    message?: string;
  }>;
};

type MemberRow = {
  id: string;
  name: string;
  gender: "형제" | "자매";
  department_id: number | null;
  departments: { name: string } | null;
};

type AttendanceRecordRow = {
  member_id: string;
  status: "정상출석" | "지각" | "결석" | "행사";
  note: string | null;
};

function compareGenderOrder(a: "형제" | "자매", b: "형제" | "자매") {
  if (a === b) {
    return 0;
  }
  return a === "형제" ? -1 : 1;
}

export default async function AttendanceCheckPage({ searchParams }: AttendanceCheckPageProps) {
  const params = await searchParams;
  const { supabase } = await requireAdminSession();
  const entryDate = resolveAttendanceEntryDate({ requestedDate: params.meetingDate, periodKey: params.period });
  const { date: selectedMeetingDate, period, selectedKey } = entryDate;

  const [meetingTypes, { data: members }, departmentHistory] = await Promise.all([
    loadEntryMeetingTypes(supabase, entryDate),
    supabase
      .from("members")
      .select("id, name, gender, department_id, departments(name)")
      .eq("is_active", true)
      .order("name"),
    loadDepartmentHistory(supabase, selectedMeetingDate),
  ]);

  const selectedMeetingTypeName = params.meetingTypeName?.trim() ?? "";
  const typedYear = meetingTypeYear(selectedMeetingTypeName);
  const typedYearMismatch = Boolean(typedYear && typedYear !== entryDate.meetingYear);
  const selectedMeetingType = selectEntryMeetingType(meetingTypes, params.meetingTypeId);
  const meetingTypeUnavailable = Boolean(!selectedMeetingTypeName && params.meetingTypeId && !selectedMeetingType);
  const resolvedMeetingType = selectedMeetingTypeName
    ? meetingTypes.find((meetingType) => meetingType.name === selectedMeetingTypeName)
    : selectedMeetingType;
  const resolvedMeetingTypeId = typedYearMismatch ? undefined : resolvedMeetingType?.id;
  const newMeetingTypeName = !typedYearMismatch && !resolvedMeetingTypeId ? selectedMeetingTypeName : "";
  const canLoadAttendance = Boolean(resolvedMeetingTypeId || newMeetingTypeName);

  let existingRecords: AttendanceRecordRow[] = [];
  const exportParams = new URLSearchParams();
  if (resolvedMeetingTypeId) {
    exportParams.set("meetingTypeId", String(resolvedMeetingTypeId));
  }
  if (newMeetingTypeName) {
    exportParams.set("meetingTypeName", newMeetingTypeName);
  }
  if (selectedMeetingDate) {
    exportParams.set("meetingDate", selectedMeetingDate);
  }
  const exportHref = `/api/attendance/template?${exportParams.toString()}`;
  const sortedMembers = ((members as MemberRow[] | null) ?? [])
    .map((member) => memberDepartmentOnDate(member, selectedMeetingDate, departmentHistory))
    .map((member) => ({
      id: member.id,
      name: member.name,
      gender: member.gender,
      departmentName: member.departments?.name ?? "미지정",
    }))
    .sort((a, b) => {
      const byDepartment = compareDepartmentName(a.departmentName, b.departmentName);
      if (byDepartment !== 0) {
        return byDepartment;
      }
      const byGender = compareGenderOrder(a.gender, b.gender);
      if (byGender !== 0) {
        return byGender;
      }
      return a.name.localeCompare(b.name, "ko-KR");
    });

  if (resolvedMeetingTypeId && selectedMeetingDate) {
    const { data: meeting } = await supabase
      .from("meetings")
      .select("id")
      .eq("meeting_type_id", resolvedMeetingTypeId)
      .eq("meeting_date", selectedMeetingDate)
      .maybeSingle();

    if (meeting) {
      const { data: records } = await supabase
        .from("attendance_records")
        .select("member_id, status, note")
        .eq("meeting_id", meeting.id);
      existingRecords = (records as AttendanceRecordRow[] | null) ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        title="출석 체크"
        description="모임 종류와 날짜를 선택한 뒤 출석을 저장합니다. 2026년 12월 26일부터 새 부서 명단을 적용합니다."
      />

      <AttendancePeriodLinks
        href="/attendance/check"
        periodParameter="period"
        selectedKey={selectedKey}
        label="출석 체크 연도"
        params={{}}
        periods={ATTENDANCE_ENTRY_PERIODS}
        customLabel="날짜 직접 선택"
      />

      {params.message ? (
        <div
          className={[
            "rounded-xl border px-4 py-3 text-sm",
            params.level === "error"
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : "border-emerald-300 bg-emerald-50 text-emerald-700",
          ].join(" ")}
        >
          {params.message}
        </div>
      ) : null}

      {typedYearMismatch || meetingTypeUnavailable ? (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {typedYearMismatch
            ? `선택한 날짜에는 ${entryDate.meetingYear}년 모임 종류를 입력해 주세요.`
            : "선택한 날짜에 해당하는 모임 종류를 다시 선택해 주세요."}
        </p>
      ) : null}

      {meetingTypes.length === 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          등록된 모임 종류가 없습니다. 아래 입력란에서 모임 종류를 직접 입력하면 저장 시 자동 생성됩니다.
          <span className="ml-1">
            (<Link href="/settings" className="font-semibold underline">설정</Link>에서도 관리 가능)
          </span>
        </div>
      ) : null}

      <form key={selectedKey} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
        <input type="hidden" name="period" value={selectedKey} />
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">모임 종류 선택</span>
          <select
            name="meetingTypeId"
            defaultValue={selectedMeetingType ? String(selectedMeetingType.id) : ""}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">선택 안함</option>
            {meetingTypes.map((meetingType) => (
              <option key={meetingType.id} value={meetingType.id}>
                {meetingType.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">모임 종류 직접 입력</span>
          <input
            name="meetingTypeName"
            defaultValue={selectedMeetingTypeName}
            placeholder={`예: ${entryDate.meetingYear} 청년회 모임`}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">날짜</span>
          <input
            name="meetingDate"
            type="date"
            defaultValue={selectedMeetingDate}
            min={period?.from}
            max={period?.to}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <div className="flex items-end">
          <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
            불러오기
          </button>
        </div>
      </form>

      {canLoadAttendance ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="text-base font-semibold text-slate-900">출석 데이터 관리</h3>
          <p className="mt-1 text-sm text-slate-600">
            수정: 아래 상태 변경 후 저장 버튼 클릭 / Export: 명단 엑셀 다운로드
            <span className="ml-1">
              Import 는 아래 출석 상태 영역에서 진행하며, 엑셀 값을 먼저 표에 반영한 뒤 저장합니다.
            </span>
          </p>
          <div className="mt-3 grid gap-3 lg:grid-cols-[auto_1fr]">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={exportHref}
                className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-[#2563eb] hover:bg-blue-50"
              >
                명단 Export(.xlsx)
              </Link>

              {resolvedMeetingTypeId ? (
                <form action={deleteAttendanceByDateAction} className="contents">
                  <input type="hidden" name="meetingTypeId" value={resolvedMeetingTypeId} />
                  <input type="hidden" name="meetingDate" value={selectedMeetingDate} />
                  <button
                    type="submit"
                    className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    {selectedMeetingDate} 전체 출석 삭제
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {(members?.length ?? 0) === 0 ? (
        <p className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          활성 형제/자매 명단이 없습니다. 명단을 먼저 등록해 주세요.
        </p>
      ) : canLoadAttendance ? (
        <AttendanceCheckForm
          key={`${resolvedMeetingTypeId ?? newMeetingTypeName}-${selectedMeetingDate}`}
          meetingTypeId={resolvedMeetingTypeId}
          meetingTypeName={newMeetingTypeName || undefined}
          meetingDate={selectedMeetingDate}
          members={sortedMembers}
          existingRecords={existingRecords}
        />
      ) : (
        <p className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          모임 종류를 선택하거나 직접 입력한 뒤 불러오기를 눌러 주세요.
        </p>
      )}
    </div>
  );
}
