"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { GENDER_OPTIONS } from "@/lib/constants/domain";
import { requireAdminSession } from "@/lib/auth/session";
import { cleanText, toBoolean, toInteger } from "@/lib/utils/format";

function redirectMembers(message: string, level: "ok" | "error" = "ok"): never {
  redirect(`/members?level=${level}&message=${encodeURIComponent(message)}`);
}

type MemberPayload = {
  name: string;
  gender: string;
  birth_year: number;
  salvation_date: string | null;
  phone: string | null;
  department_id: number;
  is_active: boolean;
};

type ParsedMemberForm =
  | {
      ok: true;
      payload: MemberPayload;
    }
  | {
      ok: false;
      message: string;
    };

function normalizePhone(value: string) {
  return value.replace(/[^0-9-]/g, "").trim();
}

function validateGender(value: string) {
  return GENDER_OPTIONS.includes(value as (typeof GENDER_OPTIONS)[number]);
}

function parseMemberForm(formData: FormData): ParsedMemberForm {
  const name = cleanText(formData.get("name"));
  const gender = cleanText(formData.get("gender"));
  const birthYear = toInteger(formData.get("birth_year"));
  const salvationDate = cleanText(formData.get("salvation_date"));
  const phone = normalizePhone(cleanText(formData.get("phone")));
  const departmentId = toInteger(formData.get("department_id"));
  const isActive = toBoolean(formData.get("is_active"));

  if (!name || !validateGender(gender) || !birthYear || !departmentId) {
    return { ok: false as const, message: "필수 입력값(이름, 성별, 생년, 소속부서)을 확인해 주세요." };
  }

  return {
    ok: true,
    payload: {
      name,
      gender,
      birth_year: birthYear,
      salvation_date: salvationDate || null,
      phone: phone || null,
      department_id: departmentId,
      is_active: isActive,
    },
  };
}

export async function createMemberAction(formData: FormData) {
  const parsed = parseMemberForm(formData);
  if (!parsed.ok) {
    redirectMembers(parsed.message, "error");
  }
  const payload = parsed.payload;

  const { supabase } = await requireAdminSession();
  const { error } = await supabase.from("members").insert({
    ...payload,
    is_newcomer: false,
  });

  if (error) {
    redirectMembers(`명단 등록 실패: ${error.message}`, "error");
  }

  revalidatePath("/members");
  revalidatePath("/members/new");
  redirectMembers("형제/자매 명단이 등록되었습니다.");
}

export async function updateMemberAction(formData: FormData) {
  const memberId = cleanText(formData.get("id"));
  const parsed = parseMemberForm(formData);

  if (!memberId) {
    redirectMembers("수정 대상 ID가 누락되었습니다.", "error");
  }
  if (!parsed.ok) {
    redirectMembers(parsed.message, "error");
  }
  const payload = parsed.payload;

  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("members")
    .update(payload)
    .eq("id", memberId)
    .is("archived_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    redirectMembers(`명단 수정 실패: ${error.message}`, "error");
  }
  if (!data) {
    redirectMembers("수정할 형제/자매 정보를 찾을 수 없습니다.", "error");
  }

  revalidatePath("/members");
  revalidatePath(`/members/${memberId}/edit`);
  redirectMembers("형제/자매 정보가 수정되었습니다.");
}

export async function toggleMemberActiveAction(formData: FormData) {
  const memberId = cleanText(formData.get("id"));
  const isActive = toBoolean(formData.get("is_active"));

  if (!memberId) {
    redirectMembers("대상 형제/자매를 찾을 수 없습니다.", "error");
  }

  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("members")
    .update({ is_active: !isActive })
    .eq("id", memberId)
    .is("archived_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    redirectMembers(`상태 변경 실패: ${error.message}`, "error");
  }
  if (!data) {
    redirectMembers("대상 형제/자매를 찾을 수 없습니다.", "error");
  }

  revalidatePath("/members");
  redirectMembers(`형제/자매 상태가 ${isActive ? "비활성" : "활성"}으로 변경되었습니다.`);
}

export async function deleteMemberAction(formData: FormData) {
  const memberId = cleanText(formData.get("id"));
  const deleteAttendance = formData.get("deleteAttendance");

  if (!memberId) {
    redirectMembers("삭제 대상 형제/자매를 찾을 수 없습니다.", "error");
  }
  if (deleteAttendance !== "yes" && deleteAttendance !== "no") {
    redirectMembers("출석 기록의 삭제 여부를 선택해 주세요.", "error");
  }

  const { supabase } = await requireAdminSession();
  let message: string;

  if (deleteAttendance === "yes") {
    const { data, error } = await supabase.rpc("delete_member_with_attendance", { p_member_id: memberId });

    if (data === "has_campaign_participation") {
      redirectMembers("캠페인 기록이 있는 명단입니다. 기록을 보존하고 명단에서만 제외하려면 ‘아니오’를 선택해 주세요.", "error");
    }

    if (data === "not_found") {
      redirectMembers("삭제 대상 형제/자매를 찾을 수 없습니다.", "error");
    }

    if (error || data !== "deleted") {
      redirectMembers("명단을 삭제하지 못했습니다. 다시 시도해 주세요.", "error");
    }

    message = "명단과 출석 기록을 함께 삭제했습니다.";
  } else {
    const { data, error } = await supabase
      .from("members")
      .update({ is_active: false, archived_at: new Date().toISOString() })
      .eq("id", memberId)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      redirectMembers("명단에서 제외하지 못했습니다. 다시 시도해 주세요.", "error");
    }
    if (!data) {
      redirectMembers("명단에서 제외할 형제/자매를 찾을 수 없습니다.", "error");
    }

    message = "명단에서 제외했습니다. 과거 출석 기록은 계속 조회할 수 있습니다.";
  }

  revalidatePath("/members");
  revalidatePath("/newcomers");
  revalidatePath("/attendance/check");
  revalidatePath("/attendance/view");
  revalidatePath("/attendance/print");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/reports/score");
  redirectMembers(message);
}
