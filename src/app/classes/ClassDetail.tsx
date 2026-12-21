"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardTitle, EmptyState, Field, inputBase, inputCls } from "@/components/ui";
import { generateParentNotice } from "@/lib/ai";
import { useStore } from "@/lib/store";
import type { LessonLog } from "@/lib/types";
import { formatDateKo, newId, sortDays, today, won } from "@/lib/utils";

function blankLog(classId: string, studentId: string): LessonLog {
  return { id: "", classId, studentId, date: today(), content: "", homework: "", memo: "", parentNotice: "" };
}

/** 반 상세: 왼쪽 수강생 목록, 오른쪽 선택한 원생의 수업일지 */
export function ClassDetail({ classId, onBack }: { classId: string; onBack: () => void }) {
  const { data } = useStore();
  const cls = data.classes.find((c) => c.id === classId);
  const [studentId, setStudentId] = useState("");
  const [query, setQuery] = useState("");

  const members = useMemo(
    () =>
      data.students
        .filter((s) => s.classIds.includes(classId) && s.status !== "퇴원")
        .sort((a, b) => a.name.localeCompare(b.name, "ko")),
    [data.students, classId],
  );

  /** 원생별 가장 최근 일지 날짜 */
  const lastLog = useMemo(() => {
    const m = new Map<string, string>();
    data.lessonLogs
      .filter((l) => l.classId === classId)
      .forEach((l) => {
        if ((m.get(l.studentId) ?? "") < l.date) m.set(l.studentId, l.date);
      });
    return m;
  }, [data.lessonLogs, classId]);

  if (!cls) {
    return (
      <Card>
        <EmptyState message="반을 찾을 수 없습니다." action={<Button onClick={onBack}>반 목록으로</Button>} />
      </Card>
    );
  }

  const teacher = data.teachers.find((t) => t.id === cls.teacherId)?.name;
  const t = today();
  const shown = members.filter((s) => !query || s.name.includes(query));
  const selected = members.find((s) => s.id === studentId);
  const writtenToday = members.filter((s) => lastLog.get(s.id) === t).length;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={onBack} className="mb-2 text-sm text-indigo-600 hover:underline">← 반 목록</button>
          <h1 className="text-2xl font-bold text-slate-900">{cls.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {teacher ? `${teacher} 강사` : "강사 미지정"} · {sortDays(cls.days).join("·") || "요일 미정"} {cls.startTime}~{cls.endTime} · {won(cls.fee)}
          </p>
        </div>
        <Badge tone={writtenToday === members.length && members.length > 0 ? "green" : "amber"}>
          오늘 일지 {writtenToday} / {members.length}명
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* 왼쪽: 수강생 목록 */}
        <Card className="self-start overflow-hidden">
          <CardTitle>수강생 {members.length}명</CardTitle>
          {members.length === 0 ? (
            <EmptyState message="이 반에 배정된 원생이 없습니다. 반 목록에서 '수강생 관리'로 배정해 주세요." />
          ) : (
            <>
              <div className="border-b border-slate-100 p-3">
                <input className={`${inputBase} w-full`} placeholder="이름 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
                {shown.map((s) => {
                  const last = lastLog.get(s.id);
                  const active = s.id === studentId;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setStudentId(s.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition ${
                          active ? "bg-indigo-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <span className={`flex-1 ${active ? "font-semibold text-indigo-700" : "font-medium text-slate-800"}`}>
                          {s.name} <span className="text-xs font-normal text-slate-400">{s.grade}</span>
                        </span>
                        {s.status === "휴원" && <Badge tone="amber">휴원</Badge>}
                        {last === t ? (
                          <Badge tone="green">오늘 작성</Badge>
                        ) : (
                          <span className="text-xs text-slate-400">{last ? last.slice(5) : "기록 없음"}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>

        {/* 오른쪽: 수업일지 */}
        {selected ? (
          <LogPanel key={selected.id} classId={classId} className={cls.name} studentId={selected.id} studentName={selected.name} />
        ) : (
          <Card className="self-start">
            <EmptyState message="← 왼쪽에서 원생을 선택하면 수업일지를 작성할 수 있습니다." />
          </Card>
        )}
      </div>
    </>
  );
}

function LogPanel({
  classId, className, studentId, studentName,
}: { classId: string; className: string; studentId: string; studentName: string }) {
  const { data, saveLessonLog, removeLessonLog } = useStore();
  const history = useMemo(
    () =>
      data.lessonLogs
        .filter((l) => l.classId === classId && l.studentId === studentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.lessonLogs, classId, studentId],
  );

  // 오늘 일지가 이미 있으면 그걸 고치도록, 없으면 새로 쓰기
  const [f, setF] = useState<LessonLog>(() => history.find((l) => l.date === today()) ?? blankLog(classId, studentId));
  const set = <K extends keyof LessonLog>(key: K, value: LessonLog[K]) => setF((p) => ({ ...p, [key]: value }));
  const isNew = !f.id;

  // ✨ 가정 알림문 자동생성
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [beforeAi, setBeforeAi] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const hasSource = !!(f.content.trim() || f.homework.trim() || f.memo.trim());

  async function autoWrite() {
    setAiBusy(true);
    setAiError("");
    try {
      const notice = await generateParentNotice({
        academyName: data.settings.academyName,
        className,
        studentName,
        date: f.date,
        content: f.content,
        homework: f.homework,
        memo: f.memo,
      });
      setBeforeAi(f.parentNotice);
      set("parentNotice", notice);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  }

  async function copyNotice() {
    try {
      await navigator.clipboard.writeText(f.parentNotice);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert("복사하지 못했습니다. 글을 직접 선택해서 복사해 주세요.");
    }
  }

  function pickDate(date: string) {
    // 같은 날짜 일지가 있으면 불러오기
    const existing = history.find((l) => l.date === date);
    setF(existing ?? { ...blankLog(classId, studentId), date });
    setBeforeAi(null);
    setAiError("");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!hasSource && !f.parentNotice.trim()) {
      alert("수업 내용·과제·특이사항·가정 알림문 중 하나는 입력해 주세요.");
      return;
    }
    const saved = { ...f, id: f.id || newId() };
    saveLessonLog(saved);
    setF(saved);
  }

  function handleDelete(l: LessonLog) {
    if (!confirm(`${formatDateKo(l.date)} 수업일지를 삭제할까요?`)) return;
    removeLessonLog(l.id);
    if (l.id === f.id) setF(blankLog(classId, studentId));
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle action={!isNew && <Badge tone="indigo">저장된 일지 수정 중</Badge>}>✍️ {studentName} 수업일지</CardTitle>
        <form onSubmit={submit} className="space-y-4 p-5">
          <Field label="수업 날짜 (날짜를 바꾸면 그날 일지를 불러옵니다)">
            <input type="date" className={`${inputCls} max-w-52`} value={f.date} onChange={(e) => e.target.value && pickDate(e.target.value)} />
          </Field>
          <Field label="수업 내용">
            <textarea
              className={`${inputCls} min-h-24`}
              value={f.content}
              onChange={(e) => set("content", e.target.value)}
              placeholder="예: 연립방정식 개념, 교재 46~48쪽 풀이"
            />
          </Field>
          <Field label="과제">
            <input className={inputCls} value={f.homework} onChange={(e) => set("homework", e.target.value)} placeholder="예: 교재 49~51쪽" />
          </Field>
          <Field label="특이사항 · 태도">
            <textarea
              className={`${inputCls} min-h-16`}
              value={f.memo}
              onChange={(e) => set("memo", e.target.value)}
              placeholder="예: 집중도 좋음 / 과제 미제출 → 보호자 연락 필요"
            />
          </Field>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
            <Field label="🏠 가정 알림문 (학부모께 보낼 글)">
              <textarea
                className={`${inputCls} min-h-32 bg-white`}
                value={f.parentNotice}
                onChange={(e) => set("parentNotice", e.target.value)}
                placeholder="직접 쓰거나, 아래 ✨ 자동생성을 누르면 위의 수업 내용·과제·특이사항으로 AI가 작성합니다."
              />
            </Field>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={autoWrite}
                disabled={aiBusy || !hasSource}
                title={hasSource ? "위 내용을 바탕으로 AI가 가정 알림문을 씁니다" : "수업 내용·과제·특이사항 중 하나를 먼저 적어 주세요"}
              >
                {aiBusy ? "작성 중…" : "✨ 자동생성"}
              </Button>
              {beforeAi !== null && !aiBusy && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    set("parentNotice", beforeAi);
                    setBeforeAi(null);
                  }}
                >
                  ↩ 되돌리기
                </Button>
              )}
              {f.parentNotice.trim() && (
                <Button size="sm" variant="ghost" onClick={copyNotice}>{copied ? "✓ 복사됨" : "📋 복사"}</Button>
              )}
              {!hasSource && <span className="text-xs text-slate-400">수업 내용·과제·특이사항을 먼저 적어 주세요.</span>}
            </div>
            {aiError && <p className="mt-2 text-xs text-rose-600">⚠️ {aiError}</p>}
            {beforeAi !== null && !aiBusy && (
              <p className="mt-2 text-xs text-indigo-600">✨ AI가 작성했습니다. 내용을 확인하고 고친 뒤 저장해 주세요.</p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            {f.date !== today() && (
              <Button variant="secondary" onClick={() => pickDate(today())}>오늘 일지로</Button>
            )}
            <Button type="submit">{isNew ? "일지 저장" : "수정 저장"}</Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardTitle>지난 수업일지 {history.length}건</CardTitle>
        {history.length === 0 ? (
          <EmptyState message="아직 작성한 수업일지가 없습니다." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((l) => (
              <li key={l.id} className={`px-5 py-4 text-sm ${l.id === f.id ? "bg-indigo-50/50" : ""}`}>
                <div className="mb-1 flex items-center gap-2">
                  <span className="font-semibold text-slate-800">{formatDateKo(l.date)}</span>
                  <div className="ml-auto flex gap-1">
                    <Button size="sm" variant="secondary" onClick={() => setF(l)}>수정</Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => handleDelete(l)}>삭제</Button>
                  </div>
                </div>
                {l.content && <p className="whitespace-pre-wrap text-slate-700">{l.content}</p>}
                {l.homework && <p className="mt-1 text-slate-600">📘 과제: {l.homework}</p>}
                {l.memo && <p className="mt-1 text-amber-700">📝 {l.memo}</p>}
                {l.parentNotice && (
                  <details className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
                    <summary className="cursor-pointer text-xs font-medium text-indigo-700">🏠 가정 알림문 보기</summary>
                    <p className="mt-1 whitespace-pre-wrap">{l.parentNotice}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
