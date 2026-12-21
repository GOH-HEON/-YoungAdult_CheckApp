"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { canReadByRole, PASSWORD_CHANGE_REQUIRED_PATH } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cleanText, sanitizeRedirectPath } from "@/lib/utils/format";

function redirectLoginWithError(message: string, nextPath: string): never {
  redirect(`/login?error=${encodeURIComponent(message)}&next=${encodeURIComponent(nextPath)}`);
}

function getRequestMetadata(requestHeaders: Headers) {
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const realIp = requestHeaders.get("x-real-ip")?.trim() ?? "";
  const cfIp = requestHeaders.get("cf-connecting-ip")?.trim() ?? "";

  return {
    ipAddress: forwardedFor || realIp || cfIp || "",
    userAgent: requestHeaders.get("user-agent")?.trim() ?? "",
  };
}

export async function signInAction(formData: FormData) {
  const loginId = cleanText(formData.get("loginId")).toLowerCase();
  const password = cleanText(formData.get("password"));
  const rememberLogin = formData.get("rememberLogin") === "on";
  const nextPath = sanitizeRedirectPath(cleanText(formData.get("next")), "/dashboard");

  if (!loginId || !password) {
    redirectLoginWithError("아이디와 비밀번호를 입력해 주세요.", nextPath);
  }

  const failureMessage = "로그인에 실패했습니다. 계정 정보를 확인해 주세요.";
  if (!/^[a-z][a-z0-9._-]{1,31}$/.test(loginId)) {
    redirectLoginWithError(failureMessage, nextPath);
  }

  const adminSupabase = createSupabaseAdminClient();
  const { data: account, error: accountError } = await adminSupabase
    .from("users")
    .select("id, email, name, role, password_change_required_at")
    .eq("login_id", loginId)
    .eq("is_active", true)
    .maybeSingle();

  if (accountError || !account?.email || !canReadByRole(account.role)) {
    redirectLoginWithError(failureMessage, nextPath);
  }

  const supabase = await createSupabaseServerClient({ rememberLogin });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: account.email,
    password,
  });

  if (error) {
    redirectLoginWithError(failureMessage, nextPath);
  }

  if (data.user?.id !== account.id) {
    await supabase.auth.signOut({ scope: "local" });
    redirectLoginWithError(failureMessage, nextPath);
  }

  try {
    const { ipAddress, userAgent } = getRequestMetadata(await headers());
    const { error: historyError } = await adminSupabase.from("login_history").insert({
      user_id: account.id,
      user_name: account.name,
      user_email: data.user.email ?? account.email,
      user_role: account.role,
      signed_in_at: new Date().toISOString(),
      user_agent: userAgent || null,
      ip_address: ipAddress || null,
    });

    if (historyError) {
      console.error("Failed to write login history:", historyError.code);
    }
  } catch {
    console.error("Failed to prepare login history");
  }

  redirect(account.password_change_required_at ? PASSWORD_CHANGE_REQUIRED_PATH : nextPath);
}
