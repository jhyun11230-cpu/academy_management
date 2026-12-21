// 상담 내용 AI 요약 (Claude API)
// 서버(Vercel)에서 실행되므로 API 키가 노출되지 않고, 로그인한 사람만 쓸 수 있습니다.

import { ApiError, callClaudeTool, errorResponse, readJson, requireSignedIn, textOf } from "@/lib/server/claude";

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
    type: "object" as const,
    properties: {
      content: { type: "string", description: "정리된 상담 내용 (• 항목: 내용 형식, 줄바꿈으로 구분)" },
      subject: { type: "string", description: "관심 과목, 쉼표로 구분. 없으면 빈 문자열" },
      resultMemo: { type: "string", description: "다음에 할 일 한 줄. 없으면 빈 문자열" },
    },
    required: ["content", "subject", "resultMemo"],
  },
};

export async function POST(request: Request) {
  try {
    await requireSignedIn(request);
    const body = await readJson<{ text: string; name: string; grade: string }>(request);
    const text = textOf(body.text, 20000); // 너무 긴 글은 잘라서 요금 폭탄 방지
    if (text.length < 5) throw new ApiError(400, "요약할 상담 내용이 너무 짧습니다. 먼저 말로 입력하거나 내용을 적어 주세요.");
    const who = [textOf(body.name, 50), textOf(body.grade, 10)].filter(Boolean).join(" ");

    const out = await callClaudeTool<Partial<SummaryResult>>({
      system: SYSTEM,
      tool: TOOL,
      user: `${who ? `학생: ${who}\n` : ""}받아쓴 상담 내용:\n"""\n${text}\n"""`,
    });
    if (!out.content) throw new ApiError(502, "AI가 요약 결과를 돌려주지 않았습니다. 다시 시도해 주세요.");
    return Response.json({
      content: String(out.content).trim(),
      subject: String(out.subject ?? "").trim(),
      resultMemo: String(out.resultMemo ?? "").trim(),
    } satisfies SummaryResult);
  } catch (e) {
    return errorResponse(e);
  }
}
