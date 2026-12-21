// 상담 내용 AI 요약 (Claude API)
// - 브라우저가 아니라 서버(Vercel)에서 실행됩니다. 그래서 Claude API 키가 학부모·외부인에게 노출되지 않습니다.
// - 로그인한 사람만 쓸 수 있습니다 (Supabase 로그인 토큰 확인). 아무나 눌러 요금이 나가는 일을 막습니다.
//
// 필요한 서버 환경변수 (.env.local / Vercel → Environment Variables, 이름 앞에 NEXT_PUBLIC_ 붙이지 않기!)
//   ANTHROPIC_API_KEY   Claude API 키 (Anthropic Console에서 발급)
//   ANTHROPIC_MODEL     (선택) 사용할 모델. 비워 두면 claude-sonnet-5-5

import { createClient } from "@supabase/supabase-js";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const API_BASE = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"; // 보통은 비워 둠 (시험용)
const MAX_INPUT_CHARS = 20000; // 너무 긴 글은 잘라서 요금 폭탄 방지

export interface SummaryResult {
  content: string; // 정리된 상담 내용
  subject: string; // 관심 과목 (모르면 "")
  resultMemo: string; // 결과 메모: 다음에 할 일 (모르면 "")
}

const SYSTEM = `당신은 한국 학원의 상담 기록을 정리하는 비서입니다.
원장이 학부모·학생 상담 후 말로 받아쓴 글(오타·군더더기·반복이 섞여 있음)을 받아, 상담 기록 칸에 넣을 내용을 정리합니다.

규칙:
- 받아쓴 글에 있는 사실만 씁니다. 없는 내용(점수, 요일, 금액 등)을 지어내지 않습니다.
- content는 아래 항목 중 내용이 있는 것만, 한 줄씩 "• 항목: 내용" 형식으로 씁니다.
  현재 상황(학년·성적·고민) / 희망 사항(과목·요일·시간·목표) / 학부모 요청·걱정 / 결정 요인(비용·다른 학원 비교 등) / 기타
- 존댓말 대신 짧은 메모체(~함, ~원함)로 씁니다.
- subject에는 관심 과목만 쉼표로 적습니다 (예: "수학, 영어"). 언급이 없으면 빈 문자열.
- resultMemo에는 다음에 할 일을 한 줄로 적습니다 (예: "레벨테스트 예약 후 재연락"). 언급이 없으면 빈 문자열.`;

const TOOL = {
  name: "save_consultation_summary",
  description: "정리한 상담 기록을 저장합니다.",
  input_schema: {
    type: "object",
    properties: {
      content: { type: "string", description: "정리된 상담 내용 (• 항목: 내용 형식, 줄바꿈으로 구분)" },
      subject: { type: "string", description: "관심 과목, 쉼표로 구분. 없으면 빈 문자열" },
      resultMemo: { type: "string", description: "다음에 할 일 한 줄. 없으면 빈 문자열" },
    },
    required: ["content", "subject", "resultMemo"],
  },
} as const;

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

/** 로그인한 사람인지 확인 (Supabase를 안 쓰는 브라우저 저장 모드에서는 확인 생략) */
async function isSignedIn(request: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return true;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).auth.getUser(token);
  return !error && !!data.user;
}

export async function POST(request: Request) {
  if (!(await isSignedIn(request))) return fail(401, "로그인이 필요합니다. 다시 로그인해 주세요.");

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return fail(503, "AI 요약이 아직 설정되지 않았습니다. 서버 환경변수 ANTHROPIC_API_KEY를 등록해 주세요.");

  let body: { text?: unknown; name?: unknown; grade?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "요청 형식이 올바르지 않습니다.");
  }
  const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_INPUT_CHARS) : "";
  if (text.length < 5) return fail(400, "요약할 상담 내용이 너무 짧습니다. 먼저 말로 입력하거나 내용을 적어 주세요.");
  const who = [body.name, body.grade].filter((x) => typeof x === "string" && x).join(" ");

  const res = await fetch(`${API_BASE}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      system: SYSTEM,
      tools: [TOOL],
      tool_choice: { type: "tool", name: TOOL.name },
      messages: [
        {
          role: "user",
          content: `${who ? `학생: ${who}\n` : ""}받아쓴 상담 내용:\n"""\n${text}\n"""`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Claude API error", res.status, detail.slice(0, 500));
    if (res.status === 401) return fail(502, "Claude API 키가 올바르지 않습니다. 환경변수 ANTHROPIC_API_KEY를 확인해 주세요.");
    if (res.status === 429) return fail(429, "AI 요청이 많습니다. 잠시 후 다시 시도해 주세요.");
    if (res.status === 400 && /credit|balance/i.test(detail)) return fail(502, "Claude API 크레딧이 부족합니다. Anthropic Console에서 충전해 주세요.");
    return fail(502, `AI 요약에 실패했습니다. (Claude API ${res.status})`);
  }

  const data = (await res.json()) as { content?: { type: string; input?: Partial<SummaryResult> }[] };
  const out = data.content?.find((c) => c.type === "tool_use")?.input;
  if (!out?.content) return fail(502, "AI가 요약 결과를 돌려주지 않았습니다. 다시 시도해 주세요.");

  const result: SummaryResult = {
    content: String(out.content).trim(),
    subject: String(out.subject ?? "").trim(),
    resultMemo: String(out.resultMemo ?? "").trim(),
  };
  return Response.json(result);
}
