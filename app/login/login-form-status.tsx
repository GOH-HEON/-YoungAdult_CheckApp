"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function LoginFormStatus({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();

  return (
    <div className="relative">
      <fieldset disabled={pending} className={`min-w-0 space-y-4${pending ? " invisible" : ""}`}>
        {children}
      </fieldset>

      {pending ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between motion-safe:animate-pulse">
          <div className="space-y-1.5">
            <div className="h-4 w-12 rounded bg-slate-200" />
            <div className="h-9 rounded-lg bg-slate-100" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-16 rounded bg-slate-200" />
            <div className="h-9 rounded-lg bg-slate-100" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-3 w-4/5 rounded bg-slate-100" />
          </div>
          <div className="h-9 rounded-lg bg-slate-100" />
        </div>
      ) : null}

      <p role="status" className={pending ? "pointer-events-none absolute inset-x-0 bottom-0 flex h-9 items-center justify-center text-sm font-semibold text-slate-600" : "sr-only"}>
        {pending ? "로그인 중입니다…" : ""}
      </p>
    </div>
  );
}
