"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("학원 데이터는 브라우저에서 불러옵니다 (Supabase DB 또는 이 브라우저 저장소)."));
  return children;
}
