import { PasswordChangeForm, type PasswordChangeMessage } from "@/components/account/password-change-form";
import { requireSession } from "@/lib/auth/session";

export default async function PasswordPage({ searchParams }: { searchParams: Promise<PasswordChangeMessage> }) {
  const [{ appUser }, feedback] = await Promise.all([requireSession(), searchParams]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#2563eb]">계정 관리</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">비밀번호 변경</h2>
        <p className="mt-2 text-sm text-slate-500">{appUser?.login_id ?? "현재"} 계정의 로그인 비밀번호를 변경합니다.</p>
      </div>
      <PasswordChangeForm feedback={feedback} />
    </div>
  );
}
