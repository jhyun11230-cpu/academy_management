"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MENUS } from "@/lib/menus";
import { useAuth } from "@/lib/auth";
import { useResetToSample, useStoreStatus } from "@/lib/store";

function isActive(pathname: string, href: string) {
  // "/payments"가 "/payments-by-student"까지 켜지지 않도록 정확히 비교
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const resetToSample = useResetToSample();
  const status = useStoreStatus();
  const auth = useAuth();

  function handleSignOut() {
    if (confirm("로그아웃할까요?")) auth.signOut();
  }
  const isDb = status.mode === "supabase";

  function handleReset() {
    const msg = isDb
      ? "DB의 모든 데이터를 지우고 샘플 데이터로 바꿀까요?\n이 프로그램을 쓰는 모든 컴퓨터·휴대폰에서 지금까지 입력한 내용이 사라집니다."
      : "모든 데이터를 처음 샘플 상태로 되돌릴까요?\n지금까지 입력한 내용은 사라집니다.";
    if (confirm(msg)) resetToSample();
  }

  const statusText = status.loading
    ? "DB에서 불러오는 중…"
    : status.saving
      ? "저장 중…"
      : isDb
        ? "DB(Supabase)에 저장됩니다."
        : "개발 단계: 데이터는 이 브라우저에만 저장됩니다.";

  return (
    <div className="flex min-h-screen">
      {/* PC: 왼쪽 메뉴 */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <Link href="/" className="flex items-center gap-2 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg text-white">학</span>
          <span className="text-lg font-bold text-slate-900">학원 운영</span>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {MENUS.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive(pathname, m.href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="text-base">{m.icon}</span>
              {m.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-4 text-xs text-slate-400">
          <p className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-2 rounded-full ${isDb ? "bg-emerald-500" : "bg-amber-400"}`} />
            {statusText}
          </p>
          <button type="button" onClick={handleReset} className="mt-2 underline hover:text-slate-600">
            샘플 데이터로 초기화
          </button>
          {auth.enabled && auth.user && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="truncate text-slate-500" title={auth.user.email}>👤 {auth.user.email}</p>
              <button type="button" onClick={handleSignOut} className="mt-1 underline hover:text-slate-600">
                로그아웃
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 모바일: 상단 메뉴 */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white md:hidden">
          <div className="flex items-center justify-between px-4 pt-3">
            <span className="font-bold text-slate-900">학원 운영</span>
            {auth.enabled && auth.user && (
              <button type="button" onClick={handleSignOut} className="text-xs text-slate-500 underline">
                로그아웃
              </button>
            )}
          </div>
          <nav className="flex gap-1 overflow-x-auto px-2 py-2">
            {MENUS.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                  isActive(pathname, m.href) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {m.icon} {m.label}
              </Link>
            ))}
          </nav>
        </header>
        {status.error && (
          <div role="alert" className="flex items-start gap-3 border-b border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 md:px-8">
            <span className="flex-1">⚠️ {status.error}</span>
            <button type="button" onClick={status.dismissError} className="shrink-0 underline">
              닫기
            </button>
          </div>
        )}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
