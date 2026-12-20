"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MENUS } from "@/lib/menus";
import { useResetToSample } from "@/lib/store";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const resetToSample = useResetToSample();

  function handleReset() {
    if (confirm("모든 데이터를 처음 샘플 상태로 되돌릴까요?\n지금까지 입력한 내용은 사라집니다.")) resetToSample();
  }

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
          <p>개발 단계: 데이터는 이 브라우저에만 저장됩니다.</p>
          <button type="button" onClick={handleReset} className="mt-2 underline hover:text-slate-600">
            샘플 데이터로 초기화
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 모바일: 상단 메뉴 */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white md:hidden">
          <div className="px-4 pt-3 font-bold text-slate-900">학원 운영</div>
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
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
