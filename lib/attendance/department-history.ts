import type { SupabaseClient } from "@supabase/supabase-js";

type MemberDepartment = {
  id: string;
  department_id: number | null;
  departments: { name: string } | null;
};

type HistoricalDepartment = {
  member_id: string;
  effective_until: string;
  department_id: number;
  departments: { name: string } | null;
};

export async function loadDepartmentHistory(supabase: SupabaseClient, fromDate: string) {
  const history = new Map<string, HistoricalDepartment[]>();
  const date = new Date(`${fromDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== fromDate) {
    return history;
  }

  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("member_department_history")
      .select("member_id, effective_until, department_id, departments(name)")
      .gt("effective_until", fromDate)
      .order("effective_until")
      .order("member_id")
      .range(offset, offset + pageSize - 1)
      .returns<HistoricalDepartment[]>();

    if (error) {
      throw new Error("출석 날짜에 해당하는 부서 편성을 불러오지 못했습니다.", { cause: error });
    }

    for (const row of data) {
      const memberHistory = history.get(row.member_id) ?? [];
      memberHistory.push(row);
      history.set(row.member_id, memberHistory);
    }

    if (data.length < pageSize) {
      return history;
    }
  }
}

export function memberDepartmentOnDate<T extends MemberDepartment>(
  member: T,
  meetingDate: string,
  history: ReadonlyMap<string, readonly HistoricalDepartment[]>,
): T {
  const previous = history.get(member.id)?.find((entry) => meetingDate < entry.effective_until);
  return previous
    ? { ...member, department_id: previous.department_id, departments: previous.departments }
    : member;
}
