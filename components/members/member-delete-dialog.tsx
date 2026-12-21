"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import { deleteMemberAction } from "@/app/(admin)/members/actions";

function DeleteChoices() {
  const { pending } = useFormStatus();

  return (
    <div className="flex justify-end gap-2">
      <button
        type="submit"
        name="deleteAttendance"
        value="no"
        disabled={pending}
        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        아니오
      </button>
      <button
        type="submit"
        name="deleteAttendance"
        value="yes"
        disabled={pending}
        className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
      >
        예
      </button>
    </div>
  );
}

export function MemberDeleteDialog({ memberId, memberName }: { memberId: string; memberName: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
      >
        삭제
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/45"
      >
        <form action={deleteMemberAction} className="space-y-4">
          <input type="hidden" name="id" value={memberId} />
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="text-base font-semibold">출석 기록을 함께 삭제하시겠습니까?</h2>
            <button
              type="button"
              aria-label="취소"
              onClick={() => dialogRef.current?.close()}
              className="rounded px-2 text-lg leading-6 text-slate-600 hover:bg-slate-100"
            >
              ×
            </button>
          </div>
          <p id={descriptionId} className="text-sm leading-6 text-slate-600">
            {memberName} 님의 명단과 출석 기록을 모두 삭제하려면 ‘예’를 선택하세요.
            출석 기록을 보존하고 명단에서만 제외하려면 ‘아니오’를 선택하세요.
          </p>
          <DeleteChoices />
        </form>
      </dialog>
    </>
  );
}
