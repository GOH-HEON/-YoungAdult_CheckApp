import { redirect } from "next/navigation";

import { PasswordChangeForm, type PasswordChangeMessage } from "@/components/account/password-change-form";
import { signOutAction } from "@/lib/auth/actions";
import { requireSession } from "@/lib/auth/session";

export default async function RequiredPasswordPage({ searchParams }: { searchParams: Promise<PasswordChangeMessage> }) {
  const [{ appUser }, feedback] = await Promise.all([
    requireSession({ allowRequiredPasswordChange: true }),
    searchParams,
  ]);

  if (!appUser?.password_change_required_at) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <section className="w-full max-w-md space-y-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">첫 로그인 비밀번호 변경</h1>
          <p className="text-sm text-slate-600">새 비밀번호를 저장하면 청년회 사이트를 이용할 수 있습니다.</p>
        </div>
        <PasswordChangeForm requiredChange feedback={feedback} />
        <form action={signOutAction} className="flex justify-end">
          <button type="submit" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            로그아웃
          </button>
        </form>
      </section>
    </main>
  );
}
