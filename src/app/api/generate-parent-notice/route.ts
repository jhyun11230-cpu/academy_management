// 수업일지 → 가정 알림문 자동 작성 (Claude API)
// 수업 내용·과제·특이사항을 바탕으로 학부모께 보낼 알림문을 씁니다.
// 서버(Vercel)에서 실행되므로 API 키가 노출되지 않고, 로그인한 사람만 쓸 수 있습니다.

import { ApiError, callClaudeTool, errorResponse, readJson, requireSignedIn, textOf } from "@/lib/server/claude";

interface Input {
  academyName: string;
  className: string;
  studentName: string;
  date: string;
  content: string;
  homework: string;
  memo: string;
}

const SYSTEM = `당신은 한국 학원 선생님을 돕는 비서입니다.
선생님이 적은 수업일지(수업 내용·과제·특이사항)를 바탕으로, 학부모님께 카카오톡이나 문자로 보낼 "가정 알림문"을 씁니다.

규칙:
- 수업일지에 있는 사실만 씁니다. 점수·진도·날짜 등 없는 내용을 지어내지 않습니다.
- 정중하고 따뜻한 존댓말로, 4~7문장 정도로 짧게 씁니다. 이모지는 쓰지 않습니다.
- 순서: 인사(학생 이름 포함) → 오늘 배운 내용 → 과제 안내(있을 때만) → 학생 모습·당부(특이사항이 있을 때만) → 마무리 인사.
- 특이사항이 부정적인 내용(과제 미제출, 집중 부족 등)이면 비난하지 말고, 사실을 부드럽게 전하고 가정에서의 협조를 정중히 부탁합니다.
- 선생님 내부 메모처럼 보이는 표현(예: "→ 보호자 연락 필요")은 학부모에게 맞는 말로 바꿉니다.
- 학원 이름이 주어지면 마지막에 "○○ 드림"으로 끝냅니다.`;

const TOOL = {
  name: "save_parent_notice",
  description: "학부모께 보낼 가정 알림문을 저장합니다.",
  input_schema: {
    type: "object" as const,
    properties: {
      notice: { type: "string", description: "가정 알림문 본문 (문단 사이 줄바꿈 가능)" },
    },
    required: ["notice"],
  },
};

export async function POST(request: Request) {
  try {
    await requireSignedIn(request);
    const b = await readJson<Input>(request);
    const content = textOf(b.content);
    const homework = textOf(b.homework, 1000);
    const memo = textOf(b.memo, 2000);
    if (!content && !homework && !memo) {
      throw new ApiError(400, "수업 내용·과제·특이사항 중 하나 이상을 먼저 적어 주세요.");
    }

    const lines = [
      textOf(b.academyName, 50) && `학원: ${textOf(b.academyName, 50)}`,
      textOf(b.className, 50) && `반: ${textOf(b.className, 50)}`,
      `학생: ${textOf(b.studentName, 30) || "(이름 없음)"}`,
      textOf(b.date, 10) && `수업 날짜: ${textOf(b.date, 10)}`,
      `수업 내용: ${content || "(없음)"}`,
      `과제: ${homework || "(없음)"}`,
      `특이사항·태도: ${memo || "(없음)"}`,
    ].filter(Boolean);

    const out = await callClaudeTool<{ notice?: string }>({
      system: SYSTEM,
      tool: TOOL,
      maxTokens: 1000,
      user: `수업일지:\n${lines.join("\n")}`,
    });
    const notice = String(out.notice ?? "").trim();
    if (!notice) throw new ApiError(502, "AI가 알림문을 돌려주지 않았습니다. 다시 시도해 주세요.");
    return Response.json({ notice });
  } catch (e) {
    return errorResponse(e);
  }
}
