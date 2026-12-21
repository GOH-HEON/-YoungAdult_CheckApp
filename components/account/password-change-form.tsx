import Link from "next/link";
import { updateCurrentPasswordAction } from "@/app/(admin)/account/password/actions";

export type PasswordChangeMessage = {
  level?: "ok" | "error";
  message?: string;
};

export function PasswordChangeForm({
  requiredChange = false,
  feedback,
}: {
  requiredChange?: boolean;
  feedback: PasswordChangeMessage;
}) {
  const inputClass = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20";

  return (
    <>
      {feedback.message ? (
        <p
          role={feedback.level === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${feedback.level === "error"
            ? "border-rose-300 bg-rose-50 text-rose-700"
            : "border-emerald-300 bg-emerald-50 text-emerald-700"}`}
        >
          {feedback.message}
        </p>
      ) : null}

      <form action={updateCurrentPasswordAction} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">{requiredChange ? "임시 비밀번호" : "현재 비밀번호"}</span>
          <input name="currentPassword" type="password" required autoComplete="current-password" className={inputClass} />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">새 비밀번호</span>
          <input name="password" type="password" minLength={6} required autoComplete="new-password" className={inputClass} />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">새 비밀번호 확인</span>
          <input name="confirmPassword" type="password" minLength={6} required autoComplete="new-password" className={inputClass} />
        </label>

        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
          비밀번호는 6자 이상이며 영문자와 특수문자를 포함해야 합니다.
        </p>

        <div className="flex items-center justify-end gap-2">
          {!requiredChange ? (
            <Link href="/dashboard" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              취소
            </Link>
          ) : null}
          <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
            변경 저장
          </button>
        </div>
      </form>
    </>
  );
}
