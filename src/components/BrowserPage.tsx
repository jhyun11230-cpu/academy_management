import { Suspense, type ReactNode } from "react";
import { BrowserOnly } from "./BrowserOnly";

/**
 * 메뉴 화면 내용을 브라우저에서만 그리는 틀.
 * 데이터는 브라우저에서 불러오므로(Supabase DB 또는 localStorage) 서버에서는 '불러오는 중' 화면만 미리 만들어 둡니다.
 * DB에서 불러오는 동안에도 이 '불러오는 중' 화면이 보입니다.
 * (왼쪽 메뉴 같은 공통 틀은 서버에서 미리 그려져서 바로 보입니다.)
 */
export function BrowserPage({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      }
    >
      <BrowserOnly>{children}</BrowserOnly>
    </Suspense>
  );
}
