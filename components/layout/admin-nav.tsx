"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/ui/icon";

type NavChild = {
  href: string;
  label: string;
  icon: "members" | "newcomer" | "plus-user" | "attendance" | "view-attendance" | "reports";
  requiresWrite?: boolean;
};

type NavEntry = {
  href?: string;
  label: string;
  icon: "dashboard" | "members" | "attendance" | "reports" | "history" | "settings";
  requiresWrite?: boolean;
  requiresPersonalNotes?: boolean;
  children?: NavChild[];
};

const navEntries: NavEntry[] = [
  { href: "/dashboard", label: "대시보드", icon: "dashboard" },
  {
    label: "인원관리",
    icon: "members",
    children: [
      { href: "/members", label: "형제/자매 명단", icon: "members" },
      { href: "/members/new", label: "명단 등록", icon: "newcomer", requiresWrite: true },
      { href: "/newcomers", label: "새 가족", icon: "plus-user" },
    ],
  },
  {
    label: "출석관리",
    icon: "attendance",
    children: [
      { href: "/attendance/check", label: "출석체크", icon: "attendance", requiresWrite: true },
      { href: "/attendance/view", label: "출석조회", icon: "view-attendance" },
      { href: "/attendance/print", label: "출석부 인쇄", icon: "reports" },
    ],
  },
  { href: "/reports", label: "리포트", icon: "reports" },
  { href: "/login-history", label: "접속 기록", icon: "history", requiresPersonalNotes: true },
  { href: "/settings", label: "설정", icon: "settings", requiresWrite: true },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function getTopMenuClass(active: boolean) {
  return [
    "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold leading-none transition",
    active ? "bg-[#2563eb] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
  ].join(" ");
}

export function AdminNav({
  canWrite,
  canAccessPersonalNotes,
}: {
  canWrite: boolean;
  canAccessPersonalNotes: boolean;
}) {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const visibleEntries = navEntries.filter(
    (entry) => (!entry.requiresWrite || canWrite) && (!entry.requiresPersonalNotes || canAccessPersonalNotes),
  );

  return (
    <nav aria-label="관리자 메뉴" className="relative flex min-w-0 flex-1 flex-wrap items-center gap-x-0.5">
      {visibleEntries.map((entry) => {
        const children = (entry.children ?? []).filter((child) => !child.requiresWrite || canWrite);
        const active = entry.href
          ? isActivePath(pathname, entry.href)
          : children.some((child) => isActivePath(pathname, child.href));

        if (children.length > 0) {
          return (
            <div
              key={entry.label}
              className="shrink-0 py-2 sm:relative"
              onMouseEnter={() => setOpenMenu(entry.label)}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                className={getTopMenuClass(active)}
                onClick={() => setOpenMenu((current) => (current === entry.label ? null : entry.label))}
              >
                <Icon name={entry.icon} className="h-4 w-4" filled={active && entry.icon === "dashboard"} />
                <span>{entry.label}</span>
                <span className="text-xs font-semibold leading-none opacity-70">▾</span>
              </button>

              <div
                className={[
                  "absolute inset-x-0 z-40 mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-[0_18px_45px_-18px_rgba(15,23,42,0.35)] transition sm:right-auto sm:top-full sm:mt-0 sm:w-56",
                  openMenu === entry.label ? "visible opacity-100" : "invisible opacity-0",
                ].join(" ")}
              >
                {children.map((child) => {
                  const childActive = isActivePath(pathname, child.href);

                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      onClick={() => setOpenMenu(null)}
                      className={[
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                        childActive
                          ? "bg-[#eff6ff] text-[#2563eb]"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-950",
                      ].join(" ")}
                    >
                      <Icon name={child.icon} className="h-4 w-4" filled={childActive && child.icon === "attendance"} />
                      {child.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        }

        if (!entry.href) {
          return null;
        }

        return (
          <Link
            key={entry.href}
            href={entry.href}
            className={getTopMenuClass(active)}
          >
            <Icon name={entry.icon} className="h-4 w-4" filled={active && entry.icon === "dashboard"} />
            <span>{entry.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
