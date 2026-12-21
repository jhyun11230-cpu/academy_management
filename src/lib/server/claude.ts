// 서버 전용: Claude API 호출 공통 도구 (Route Handler에서만 import)
// - 로그인 확인 (Supabase 토큰)
// - Claude API 호출 + 오류를 쉬운 한국어로
//
// 필요한 서버 환경변수 (.env.local / Vercel, 이름 앞에 NEXT_PUBLIC_ 붙이지 않기!)
//   ANTHROPIC_API_KEY   Claude API 키
//   ANTHROPIC_MODEL     (선택) 모델. 비워 두면 claude-sonnet-5-5

import { createClient } from "@supabase/supabase-js";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const API_BASE = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"; // 보통은 비워 둠 (시험용)

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "처리 중 오류가 났습니다. 잠시 후 다시 시도해 주세요." }, { status: 500 });
}

/** 로그인한 사람인지 확인 (Supabase를 안 쓰는 브라우저 저장 모드에서는 확인 생략) */
export async function requireSignedIn(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).auth.getUser(token);
    if (!error && data.user) return;
  }
  throw new ApiError(401, "로그인이 필요합니다. 다시 로그인해 주세요.");
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  try {
    return (await request.json()) as Partial<T>;
  } catch {
    throw new ApiError(400, "요청 형식이 올바르지 않습니다.");
  }
}

/** 글자만 꺼내기 (너무 길면 자름) */
export const textOf = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

interface ToolSpec {
  name: string;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required: string[] };
}

/**
 * Claude에게 정해진 모양(tool)으로 답을 받아 옴.
 * 답이 항상 같은 칸으로 오므로 화면에 바로 채워 넣을 수 있음.
 */
export async function callClaudeTool<T>(opts: { system: string; user: string; tool: ToolSpec; maxTokens?: number }): Promise<T> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new ApiError(503, "AI 기능이 아직 설정되지 않았습니다. 서버 환경변수 ANTHROPIC_API_KEY를 등록해 주세요.");
  }

  const res = await fetch(`${API_BASE}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 1500,
      system: opts.system,
      tools: [opts.tool],
      tool_choice: { type: "tool", name: opts.tool.name },
      messages: [{ role: "user", content: opts.user }],
    }),
  }).catch(() => {
    throw new ApiError(502, "Claude API에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Claude API error", res.status, detail.slice(0, 500));
    if (res.status === 401) throw new ApiError(502, "Claude API 키가 올바르지 않습니다. 환경변수 ANTHROPIC_API_KEY를 확인해 주세요.");
    if (res.status === 429) throw new ApiError(429, "AI 요청이 많습니다. 잠시 후 다시 시도해 주세요.");
    if (/credit|balance/i.test(detail)) throw new ApiError(502, "Claude API 크레딧이 부족합니다. Console에서 크레딧을 확인해 주세요.");
    throw new ApiError(502, `AI 처리에 실패했습니다. (Claude API ${res.status})`);
  }

  const data = (await res.json()) as { content?: { type: string; input?: unknown }[] };
  const out = data.content?.find((c) => c.type === "tool_use")?.input;
  if (!out) throw new ApiError(502, "AI가 결과를 돌려주지 않았습니다. 다시 시도해 주세요.");
  return out as T;
}
