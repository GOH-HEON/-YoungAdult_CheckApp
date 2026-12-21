import Link from "next/link";
import { signInAction } from "@/app/login/actions";
import { LoginFormStatus } from "@/app/login/login-form-status";
import { hasSupabaseEnv, hasSupabaseServiceRoleEnv } from "@/lib/supabase/env";
import { sanitizeRedirectPath } from "@/lib/utils/format";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    next?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next, "/dashboard");
  const hasEnv = hasSupabaseEnv() && hasSupabaseServiceRoleEnv();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">청년회 로그인</h1>
        <p className="mt-2 text-sm text-slate-600">
          발급받은 아이디와 비밀번호를 입력해 주세요.
        </p>
        {!hasEnv ? (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            로그인에 필요한 서버 설정을 관리자에게 문의해 주세요.
          </p>
        ) : null}
        {params.error ? (
          <p className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {params.error}
          </p>
        ) : null}

        <form action={signInAction} className="mt-6">
          <input name="next" type="hidden" value={nextPath} />
          <LoginFormStatus>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="loginId">
                아이디
              </label>
              <input
                id="loginId"
                name="loginId"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                maxLength={32}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">
                비밀번호
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="********"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  name="rememberLogin"
                  type="checkbox"
                  aria-describedby="remember-login-help"
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                이 기기에서 로그인 상태 유지
              </label>
              <p id="remember-login-help" className="text-xs leading-relaxed text-slate-500">
                개인 기기에서만 선택하세요. 마지막 로그인 상태 갱신 후 30일 동안 유지합니다.
              </p>
            </div>
            <button
              type="submit"
              disabled={!hasEnv}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              로그인
            </button>
          </LoginFormStatus>
        </form>

        <Link
          href="/dashboard"
          className="mt-4 inline-flex items-center text-sm font-medium text-blue-700 hover:underline"
        >
          로그인 상태라면 대시보드로 이동
        </Link>
      </section>
    </main>
  );
}
