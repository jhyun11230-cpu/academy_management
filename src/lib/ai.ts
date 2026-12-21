"use client";

import { supabase } from "./supabase";

export interface ConsultationSummary {
  content: string;
  subject: string;
  resultMemo: string;
}

/** 서버의 AI 요약(Claude API)을 부름. 로그인 토큰을 함께 보냄 */
export async function summarizeConsultation(input: { text: string; name: string; grade: string }): Promise<ConsultationSummary> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  if (token) headers.authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch("/api/summarize-consultation", { method: "POST", headers, body: JSON.stringify(input) });
  } catch {
    throw new Error("서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
  }
  const body = (await res.json().catch(() => ({}))) as Partial<ConsultationSummary> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `AI 요약에 실패했습니다. (${res.status})`);
  return { content: body.content ?? "", subject: body.subject ?? "", resultMemo: body.resultMemo ?? "" };
}
