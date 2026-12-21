import { AttendancePeriodLinks } from "@/components/attendance/attendance-period-links";
import { PageTitle } from "@/components/ui/page-title";
import { PrintTrigger } from "@/components/ui/print-trigger";
import { loadDepartmentHistory, memberDepartmentOnDate } from "@/lib/attendance/department-history";
import { ATTENDANCE_ENTRY_PERIODS, loadEntryMeetingTypes, resolveAttendanceEntryDate, selectEntryMeetingType } from "@/lib/attendance/entry-period";
import { createPageReadClient, requireSession } from "@/lib/auth/session";
import { compareDepartmentName } from "@/lib/utils/department-order";

type AttendancePrintPageProps = {
  searchParams: Promise<{
    meetingTypeId?: string;
    meetingDate?: string;
    period?: string;
    departmentId?: string;
  }>;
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
  member_id: string;
  status: "정상출석" | "지각" | "결석" | "행사";
  note: string | null;
  members: (MemberRow & { archived_at: string | null }) | null;
};

type SheetMember = {
  id: string;
  name: string;
  gender: "형제" | "자매";
  departmentId: number | null;
  departmentName: string;
};

type DepartmentSheetGroup = {
  departmentId: number | null;
  departmentName: string;
  brothers: SheetMember[];
  sisters: SheetMember[];
};

// 형제는 부장 → 차장, 자매는 자매조장 → 부조장 순서로 인쇄한다.
const PRINT_LEADER_ORDER: Record<string, { brothers: string[]; sisters: string[] }> = {
  겸손부: {
    brothers: ["이준희", "안경훈"],
    sisters: ["한수연", "이지원"],
  },
  하나부: {
    brothers: ["전인수", "전보광"],
    sisters: ["안미정", "송예림"],
  },
  화평부: {
    brothers: ["진원태", "안중민"],
    sisters: ["소지원", "이현수"],
  },
  온유부: {
    brothers: ["신대한", "송태종"],
    sisters: ["송예솜", "윤다현"],
  },
  소명부: {
    brothers: ["배훤", "이준희"],
    sisters: ["소지원", "이지원"],
  },
  보라부: {
    brothers: ["전인수", "김재은"],
    sisters: ["문서윤", "송예림"],
  },
  뿌리부: {
    brothers: ["신대한", "전보광"],
    sisters: ["안미정", "김설아"],
  },
  은혜부: {
    brothers: ["진원태", "김준수"],
    sisters: ["송예솜", "한수연"],
  },
};

function sortSheetMembers(members: SheetMember[], leaderNames: string[] = []) {
  const leaderRanks = new Map(leaderNames.map((name, index) => [name, index]));

  members.sort((a, b) => {
    const rankDiff =
      (leaderRanks.get(a.name) ?? leaderNames.length) -
      (leaderRanks.get(b.name) ?? leaderNames.length);

    return rankDiff || a.name.localeCompare(b.name, "ko-KR");
  });
}

function toPrintableValue(value: string | null | undefined) {
  return value?.trim() ?? "";
}

export default async function AttendancePrintPage({ searchParams }: AttendancePrintPageProps) {
  const params = await searchParams;
  const session = await requireSession();
  const supabase = createPageReadClient(session.appUser, session.supabase);
  const entryDate = resolveAttendanceEntryDate({ requestedDate: params.meetingDate, periodKey: params.period });
  const { date: selectedMeetingDate, period, selectedKey } = entryDate;

  const [meetingTypes, { data: departments }, { data: members }, departmentHistory] = await Promise.all([
    loadEntryMeetingTypes(supabase, entryDate),
    supabase.from("departments").select("id, name"),
    supabase
      .from("members")
      .select("id, name, gender, department_id, departments(name)")
      .eq("is_active", true)
      .order("name"),
    loadDepartmentHistory(supabase, selectedMeetingDate),
  ]);

  const selectedMeetingType = selectEntryMeetingType(meetingTypes, params.meetingTypeId);
  const selectedMeetingTypeId = selectedMeetingType?.id;
  const meetingTypeUnavailable = Boolean(params.meetingTypeId && !selectedMeetingType);
  const selectedDepartmentId = Number.parseInt(params.departmentId ?? "", 10);

  const membersById = new Map(((members as MemberRow[] | null) ?? []).map((member) => [member.id, member]));
  const attendanceMap = new Map<string, AttendanceRecordRow>();
  if (selectedMeetingTypeId && selectedMeetingDate) {
    const { data: meeting } = await supabase
      .from("meetings")
      .select("id")
      .eq("meeting_type_id", selectedMeetingTypeId)
      .eq("meeting_date", selectedMeetingDate)
      .maybeSingle();

    if (meeting) {
      const { data: records } = await supabase
        .from("attendance_records")
        .select("member_id, status, note, members(id, name, gender, department_id, archived_at, departments(name))")
        .eq("meeting_id", meeting.id);

      ((records as AttendanceRecordRow[] | null) ?? []).forEach((record) => {
        attendanceMap.set(record.member_id, record);
        if (record.members?.archived_at) {
          membersById.set(record.member_id, record.members);
        }
      });
    }
  }

  const normalizedMembers = [...membersById.values()]
    .map((member) => memberDepartmentOnDate(member, selectedMeetingDate, departmentHistory))
    .map<SheetMember>((member) => ({
      id: member.id,
      name: member.name,
      gender: member.gender,
      departmentId: member.department_id,
      departmentName: member.departments?.name ?? "미지정",
    }));

  const filteredMembers = normalizedMembers.filter(
    (member) => Number.isNaN(selectedDepartmentId) || member.departmentId === selectedDepartmentId,
  );

  const groupsMap = new Map<string, DepartmentSheetGroup>();
  filteredMembers.forEach((member) => {
    const key = `${member.departmentId ?? "none"}::${member.departmentName}`;
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        departmentId: member.departmentId,
        departmentName: member.departmentName,
        brothers: [],
        sisters: [],
      });
    }

    const group = groupsMap.get(key);
    if (!group) {
      return;
    }

    if (member.gender === "형제") {
      group.brothers.push(member);
    } else {
      group.sisters.push(member);
    }
  });

  groupsMap.forEach((group) => {
    const leaderOrder = PRINT_LEADER_ORDER[group.departmentName];
    sortSheetMembers(group.brothers, leaderOrder?.brothers);
    sortSheetMembers(group.sisters, leaderOrder?.sisters);
  });

  const departmentGroups = Array.from(groupsMap.values()).sort((a, b) =>
    compareDepartmentName(a.departmentName, b.departmentName),
  );

  const rosterDepartmentIds = new Set(normalizedMembers.map((member) => member.departmentId));
  const sortedDepartments = ((departments as DepartmentRow[] | null) ?? [])
    .filter((department) => rosterDepartmentIds.has(department.id) || department.id === selectedDepartmentId)
    .sort((a, b) => compareDepartmentName(a.name, b.name));
  const selectedDepartment = sortedDepartments.find((department) => department.id === selectedDepartmentId);

  if (
    departmentGroups.length === 0 &&
    !Number.isNaN(selectedDepartmentId) &&
    selectedDepartment
  ) {
    departmentGroups.push({
      departmentId: selectedDepartment.id,
      departmentName: selectedDepartment.name,
      brothers: [],
      sisters: [],
    });
  }

  return (
    <div className="attendance-print-root space-y-6">
      <div className="no-print">
        <PageTitle
          title="출석부 인쇄"
          description="부서별 형제/자매 출석부를 A4 세로 양식으로 인쇄합니다."
        />
      </div>

      <div className="no-print">
        <AttendancePeriodLinks
          href="/attendance/print"
          periodParameter="period"
          selectedKey={selectedKey}
          label="출석부 인쇄 연도"
          params={{}}
          periods={ATTENDANCE_ENTRY_PERIODS}
          customLabel="날짜 직접 선택"
        />
      </div>

      <section className="no-print rounded-xl border border-slate-200 bg-slate-50 p-4">
        <form key={selectedKey} className="grid gap-3 md:grid-cols-5">
          <input type="hidden" name="period" value={selectedKey} />
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">모임 종류</span>
            <select
              name="meetingTypeId"
              defaultValue={selectedMeetingTypeId ? String(selectedMeetingTypeId) : ""}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {meetingTypes.length === 0 ? <option value="">해당 기간의 모임 종류가 없습니다.</option> : null}
              {meetingTypes.map((meetingType) => (
                <option key={meetingType.id} value={meetingType.id}>
                  {meetingType.name}
                </option>
              ))}
            </select>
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

          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">소속부서</span>
            <select
              name="departmentId"
              defaultValue={!Number.isNaN(selectedDepartmentId) ? String(selectedDepartmentId) : ""}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="">전체 부서</option>
              {sortedDepartments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
            >
              양식 불러오기
            </button>
          </div>

          {!meetingTypeUnavailable ? (
            <div className="flex items-end">
              <PrintTrigger label="A4 인쇄" className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white" />
            </div>
          ) : null}
        </form>
      </section>

      {meetingTypeUnavailable ? (
        <p role="alert" className="no-print rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          선택한 날짜에 해당하는 모임 종류를 다시 선택해 주세요.
        </p>
      ) : departmentGroups.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          인쇄할 명단이 없습니다. 필터 조건을 확인해 주세요.
        </p>
      ) : (
        <div className="print-group-list space-y-4">
          {departmentGroups.map((group) => {
            const rowCount = Math.max(group.brothers.length, group.sisters.length, 1);
            const rows = Array.from({ length: rowCount }, (_, index) => {
              const brother = group.brothers[index];
              const sister = group.sisters[index];
              const brotherRecord = brother ? attendanceMap.get(brother.id) : null;
              const sisterRecord = sister ? attendanceMap.get(sister.id) : null;

              return {
                key: `${group.departmentName}-${index}`,
                brotherName: brother?.name ?? "",
                brotherStatus: toPrintableValue(brotherRecord?.status),
                brotherNote: toPrintableValue(brotherRecord?.note),
                sisterName: sister?.name ?? "",
                sisterStatus: toPrintableValue(sisterRecord?.status),
                sisterNote: toPrintableValue(sisterRecord?.note),
              };
            });

            return (
              <section
                key={`${group.departmentId ?? "none"}-${group.departmentName}`}
                className="print-sheet rounded-xl border border-slate-700 bg-white p-4"
              >
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <h3 className="print-sheet-title text-lg font-bold text-slate-900">{group.departmentName} 출석부</h3>
                  <p className="print-sheet-meta text-sm text-slate-700">
                    모임: {selectedMeetingType?.name ?? "미지정"} / 날짜: {selectedMeetingDate}
                  </p>
                </div>

                <table className="w-full border-collapse border border-slate-700 text-sm">
                  <colgroup>
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "9%" }} />
                    <col style={{ width: "25%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "9%" }} />
                    <col style={{ width: "25%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th colSpan={3} className="border border-slate-700 bg-slate-100 px-2 py-2 text-center font-semibold">
                        형제
                      </th>
                      <th colSpan={3} className="border border-slate-700 bg-slate-100 px-2 py-2 text-center font-semibold">
                        자매
                      </th>
                    </tr>
                    <tr>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">이름</th>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">출석</th>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">비고</th>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">이름</th>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">출석</th>
                      <th className="border border-slate-700 px-2 py-2 text-center font-semibold">비고</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.key}>
                        <td className="h-8 border border-slate-700 px-2 py-1 text-center">{row.brotherName}</td>
                        <td className="h-8 border border-slate-700 px-2 py-1 text-center">{row.brotherStatus}</td>
                        <td className="h-8 border border-slate-700 px-2 py-1">{row.brotherNote}</td>
                        <td className="h-8 border border-slate-700 px-2 py-1 text-center">{row.sisterName}</td>
                        <td className="h-8 border border-slate-700 px-2 py-1 text-center">{row.sisterStatus}</td>
                        <td className="h-8 border border-slate-700 px-2 py-1">{row.sisterNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>
      )}

      <style>{`
        @page {
          size: A4 portrait;
          margin: 6mm;
        }

        @media print {
          header,
          aside {
            display: none !important;
          }

          main {
            border: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
            background: #ffffff !important;
          }

          .no-print {
            display: none !important;
          }

          .attendance-print-root {
            margin: 0 !important;
            padding: 0 !important;
            font-size: 10px !important;
            line-height: 1.15 !important;
          }

          .print-sheet {
            border-radius: 0 !important;
            break-after: page;
            page-break-after: always;
            break-inside: avoid;
            page-break-inside: avoid;
            box-shadow: none !important;
            padding: 2.5mm !important;
          }

          .print-sheet:last-child {
            break-after: auto;
            page-break-after: auto;
          }

          .print-sheet-title {
            font-size: 11px !important;
            line-height: 1.2 !important;
          }

          .print-sheet-meta {
            font-size: 9px !important;
            line-height: 1.1 !important;
          }

          .print-sheet table {
            font-size: 9px !important;
          }

          .print-sheet th,
          .print-sheet td {
            padding: 1.2mm !important;
          }
        }
      `}</style>
    </div>
  );
}
