"use server";

import { redirect } from "next/navigation";

import { PASSWORD_CHANGE_REQUIRED_PATH, requireSession } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { cleanText } from "@/lib/utils/format";

function redirectPasswordPage(path: string, message: string, level: "ok" | "error" = "ok"): never {
  const params = new URLSearchParams({
    level,
    message,
  });

  redirect(`${path}?${params.toString()}`);
}

function isValidPassword(password: string) {
  return password.length >= 6 && /[A-Za-z]/.test(password) && /[^A-Za-z0-9\s]/.test(password);
}

export async function updateCurrentPasswordAction(formData: FormData) {
  const { supabase, user, appUser } = await requireSession({ allowRequiredPasswordChange: true });
  const requiredAt = appUser?.password_change_required_at;
  const path = requiredAt ? PASSWORD_CHANGE_REQUIRED_PATH : "/account/password";
  const currentPassword = cleanText(formData.get("currentPassword"));
  const password = cleanText(formData.get("password"));
  const confirmPassword = cleanText(formData.get("confirmPassword"));

  if (!currentPassword || !password || !confirmPassword) {
    redirectPasswordPage(path, "현재 비밀번호, 새 비밀번호, 확인 값을 모두 입력해 주세요.", "error");
  }

  if (currentPassword === password) {
    redirectPasswordPage(path, "새 비밀번호는 현재 비밀번호와 다르게 입력해 주세요.", "error");
  }

  if (password !== confirmPassword) {
    redirectPasswordPage(path, "새 비밀번호와 확인 값이 일치하지 않습니다.", "error");
  }

  if (!isValidPassword(password)) {
    redirectPasswordPage(path, "비밀번호는 6자 이상이며 영문자와 특수문자를 포함해야 합니다.", "error");
  }

  const { data: verified, error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email ?? "",
    password: currentPassword,
  });

  if (verifyError || verified.user?.id !== user.id) {
    redirectPasswordPage(path, "현재 비밀번호가 일치하지 않습니다.", "error");
  }

  const { data: updated, error } = await supabase.auth.updateUser({
    password,
    current_password: currentPassword,
  });

  if (error || updated.user?.id !== user.id) {
    redirectPasswordPage(path, "비밀번호를 변경하지 못했습니다. 입력을 확인하고 다시 시도해 주세요.", "error");
  }

  if (requiredAt) {
    const { data, error: profileError } = await createSupabaseAdminClient()
      .from("users")
      .update({ password_change_required_at: null })
      .eq("id", user.id)
      .eq("is_active", true)
      .eq("password_change_required_at", requiredAt)
      .select("id")
      .maybeSingle();

    if (profileError || !data) {
      redirectPasswordPage(path, "새 비밀번호를 저장했지만 접속을 완료하지 못했습니다. 바꾼 비밀번호로 다시 로그인해 주세요.", "error");
    }

    redirect("/dashboard");
  }

  redirectPasswordPage(path, "비밀번호가 변경되었습니다.");
}
