"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("학원 데이터는 브라우저(localStorage)에 저장되어 있습니다."));
  return children;
}
