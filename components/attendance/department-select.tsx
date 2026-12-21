export type AttendanceDepartment = { id: number; name: string };

export function DepartmentSelect({
  name,
  selectedId,
  departments,
}: {
  name: string;
  selectedId: number;
  departments?: AttendanceDepartment[];
}) {
  const loading = departments === undefined;
  const value = Number.isNaN(selectedId) ? "" : String(selectedId);

  return (
    <label className="space-y-1 text-sm">
      <span className="font-medium text-slate-700">소속부서</span>
      {loading && value ? <input type="hidden" name={name} value={value} /> : null}
      <select
        name={name}
        defaultValue={loading ? "" : value}
        disabled={loading}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
      >
        <option value="">{loading ? "부서 불러오는 중…" : "전체"}</option>
        {departments?.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </select>
    </label>
  );
}
