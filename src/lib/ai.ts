"use client";

import { supabase } from "./supabase";

export interface ConsultationSummary {
  content: string;
  subject: string;
  resultMemo: string;
}

/** 서버 AI 기능 호출 공통: 로그인 토큰을 함께 보내고, 오류는 한국어 메시지로 */
async function postAi<T>(path: string, input: unknown): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  if (token) headers.authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers, body: JSON.stringify(input) });
  } catch {
    throw new Error("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `AI 처리에 실패했습니다. (${res.status})`);
  return body;
}

/** 상담 받아쓰기 → 항목별 요약 */
export async function summarizeConsultation(input: { text: string; name: string; grade: string }): Promise<ConsultationSummary> {
  const b = await postAi<Partial<ConsultationSummary>>("/api/summarize-consultation", input);
  return { content: b.content ?? "", subject: b.subject ?? "", resultMemo: b.resultMemo ?? "" };
}

/** 수업일지 → 가정 알림문 */
export async function generateParentNotice(input: {
  academyName: string;
  className: string;
  studentName: string;
  date: string;
  content: string;
  homework: string;
  memo: string;
}): Promise<string> {
  const b = await postAi<{ notice?: string }>("/api/generate-parent-notice", input);
  return b.notice ?? "";
}
