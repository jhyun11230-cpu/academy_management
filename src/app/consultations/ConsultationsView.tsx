"use client";

import { useMemo, useState, type FormEvent } from "react";
import { summarizeConsultation } from "@/lib/ai";
import { useDictation } from "@/lib/dictation";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Segmented, StatCard, inputBase, inputCls, tableCls, type Tone } from "@/components/ui";
import { useStore } from "@/lib/store";
import { CONSULT_RESULTS, GRADES, type ConsultResult, type Consultation, type Student } from "@/lib/types";
import { formatMonthKo, formatPhone, newId, thisMonth, today } from "@/lib/utils";
import { StudentForm, blankStudent } from "../students/StudentsView";

const resultTone: Record<ConsultResult, Tone> = { 상담중: "blue", 입회: "green", 미입회: "gray" };

function blankConsultation(channel: string): Consultation {
  return {
    id: "", date: today(), name: "", grade: "중1", school: "", parentName: "", phone: "", channel, subject: "",
    content: "", result: "상담중", resultMemo: "", followUpDate: "", studentId: "",
  };
}

export function ConsultationsView() {
  const { data, saveConsultation, removeConsultation, saveStudent } = useStore();
  const [filter, setFilter] = useState<ConsultResult | "전체">("전체");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Consultation | null>(null);
  const [enrolling, setEnrolling] = useState<{ consult: Consultation; student: Student } | null>(null);

  const channels = data.settings.consultChannels;
  const month = thisMonth();
  const t = today();

  const stats = useMemo(() => {
    const monthList = data.consultations.filter((c) => c.date.startsWith(month));
    const joined = monthList.filter((c) => c.result === "입회").length;
    const decided = monthList.filter((c) => c.result !== "상담중").length;
    const pending = data.consultations.filter((c) => c.result === "상담중");
    const followToday = pending.filter((c) => c.followUpDate && c.followUpDate <= t).length;
    return { monthCount: monthList.length, joined, decided, pending: pending.length, followToday };
  }, [data.consultations, month, t]);

  const counts = useMemo(() => {
    const c: Record<ConsultResult | "전체", number> = { 전체: data.consultations.length, 상담중: 0, 입회: 0, 미입회: 0 };
    data.consultations.forEach((x) => c[x.result]++);
    return c;
  }, [data.consultations]);

  const list = useMemo(() => {
    const q = query.trim();
    const qDigits = q.replace(/\D/g, "");
    return data.consultations
      .filter((c) => filter === "전체" || c.result === filter)
      .filter((c) => {
        if (!q) return true;
        if (c.name.includes(q) || c.school.includes(q) || c.parentName.includes(q) || c.content.includes(q)) return true;
        return qDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(qDigits);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.consultations, filter, query]);

  const studentName = (id: string) => data.students.find((s) => s.id === id)?.name;

  /** 상담 내용을 바탕으로 원생 등록 창 열기 */
  function startEnroll(c: Consultation) {
    setEditing(null);
    setEnrolling({
      consult: c,
      student: {
        ...blankStudent(),
        name: c.name,
        grade: c.grade,
        school: c.school,
        parentName: c.parentName,
        parentPhone: c.phone,
        memo: `[상담 ${c.date}] ${c.content}`.trim(),
      },
    });
  }

  function handleDelete(c: Consultation) {
    if (confirm(`${c.name || "이름 없음"} 상담 기록을 삭제할까요?`)) {
      removeConsultation(c.id);
      setEditing(null);
    }
  }

  return (
    <>
      <PageHeader
        title="상담 관리"
        description="상담 내용과 결과를 기록하고, 입회로 이어진 상담은 바로 원생으로 등록합니다."
        actions={<Button onClick={() => setEditing(blankConsultation(channels[0] ?? ""))}>+ 상담 등록</Button>}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={`${formatMonthKo(month)} 상담`} value={`${stats.monthCount}건`} tone="indigo" />
        <StatCard label="입회 전환" value={`${stats.joined}명`} sub={`${formatMonthKo(month)} 기준`} tone="green" />
        <StatCard
          label="입회 전환율"
          value={stats.decided ? `${Math.round((stats.joined / stats.decided) * 100)}%` : "-"}
          sub="결과가 난 상담 중 입회 비율"
          tone="blue"
        />
        <StatCard
          label="진행 중 상담"
          value={`${stats.pending}건`}
          sub={stats.followToday ? `오늘까지 연락할 곳 ${stats.followToday}건` : "오늘 연락 예정 없음"}
          tone={stats.followToday ? "amber" : "gray"}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={(["전체", ...CONSULT_RESULTS] as const).map((v) => ({ value: v, label: `${v} ${counts[v]}` }))}
        />
        <input className={`${inputBase} w-full max-w-xs`} placeholder="이름·학교·연락처·내용 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            message={data.consultations.length === 0 ? "아직 상담 기록이 없습니다." : "조건에 맞는 상담이 없습니다."}
            action={data.consultations.length === 0 && <Button onClick={() => setEditing(blankConsultation(channels[0] ?? ""))}>첫 상담 기록하기</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">상담일</th>
                  <th className="px-4 py-3 font-medium">학생</th>
                  <th className="px-4 py-3 font-medium">연락처</th>
                  <th className="px-4 py-3 font-medium">경로 · 관심 과목</th>
                  <th className="px-4 py-3 font-medium">상담 내용</th>
                  <th className="px-4 py-3 font-medium">결과</th>
                  <th className="px-4 py-3 font-medium">다음 연락</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((c) => {
                  const due = c.result === "상담중" && c.followUpDate && c.followUpDate <= t;
                  return (
                    <tr key={c.id} className="cursor-pointer align-top hover:bg-slate-50" onClick={() => setEditing(c)}>
                      <td className="px-4 py-3 text-slate-500">{c.date}</td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">{c.name || "(이름 없음)"}</span>{" "}
                        <span className="text-xs text-slate-400">{c.grade}{c.school && ` · ${c.school}`}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {c.phone || "-"}
                        {c.parentName && <div className="text-xs text-slate-400">{c.parentName}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {c.channel || "-"}
                        {c.subject && <div className="text-xs text-slate-400">{c.subject}</div>}
                      </td>
                      <td className="max-w-sm px-4 py-3 !whitespace-normal text-slate-600">
                        <p className="line-clamp-2">{c.content || "-"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={resultTone[c.result]}>{c.result}</Badge>
                        {c.result === "입회" && c.studentId && (
                          <div className="mt-1 text-xs text-emerald-700">원생 등록됨: {studentName(c.studentId) ?? "삭제된 원생"}</div>
                        )}
                        {c.resultMemo && <div className="mt-1 max-w-48 truncate text-xs text-slate-400">{c.resultMemo}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {c.result === "상담중" && c.followUpDate ? (
                          <span className={due ? "font-semibold text-amber-600" : "text-slate-500"}>{c.followUpDate}{due && " 📞"}</span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-2 text-xs text-slate-400">행을 클릭하면 상담 내용 전체를 보고 결과를 바꿀 수 있습니다.</p>

      {editing && (
        <ConsultForm
          initial={editing}
          channels={channels}
          enrolledName={editing.studentId ? studentName(editing.studentId) : undefined}
          onClose={() => setEditing(null)}
          onSave={(c) => {
            saveConsultation(c);
            setEditing(null);
          }}
          onEnroll={(c) => {
            saveConsultation(c);
            startEnroll(c);
          }}
          onDelete={editing.id ? () => handleDelete(editing) : undefined}
        />
      )}

      {enrolling && (
        <StudentForm
          student={enrolling.student}
          onClose={() => setEnrolling(null)}
          onSave={(s) => {
            saveStudent(s);
            saveConsultation({ ...enrolling.consult, result: "입회", studentId: s.id });
            setEnrolling(null);
            alert(`${s.name} 원생을 등록하고 상담 결과를 '입회'로 바꿨습니다.`);
          }}
        />
      )}
    </>
  );
}

function ConsultForm({
  initial, channels, enrolledName, onClose, onSave, onEnroll, onDelete,
}: {
  initial: Consultation;
  channels: string[];
  enrolledName?: string;
  onClose: () => void;
  onSave: (c: Consultation) => void;
  onEnroll: (c: Consultation) => void;
  onDelete?: () => void;
}) {
  const [f, setF] = useState<Consultation>(initial);
  const isNew = !initial.id;
  const set = <K extends keyof Consultation>(key: K, value: Consultation[K]) => setF((p) => ({ ...p, [key]: value }));
  const channelOptions = f.channel && !channels.includes(f.channel) ? [...channels, f.channel] : channels;

  // 🎤 받아쓰기: 확정된 문장을 상담 내용 끝에 이어 붙임
  const dictation = useDictation((text) => {
    if (!text) return;
    setF((p) => ({ ...p, content: p.content.trim() ? `${p.content.trimEnd()} ${text}` : text }));
  });

  // ✨ AI 요약
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [beforeAi, setBeforeAi] = useState<Pick<Consultation, "content" | "subject" | "resultMemo"> | null>(null);

  async function runSummary() {
    if (dictation.listening) dictation.stop();
    setAiBusy(true);
    setAiError("");
    try {
      const r = await summarizeConsultation({ text: f.content, name: f.name, grade: f.grade });
      setBeforeAi({ content: f.content, subject: f.subject, resultMemo: f.resultMemo });
      // 이미 적어 둔 관심 과목·결과 메모는 그대로 두고, 빈 칸만 AI 결과로 채움
      setF((p) => ({ ...p, content: r.content, subject: p.subject || r.subject, resultMemo: p.resultMemo || r.resultMemo }));
    } catch (e) {
      setAiError(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  }

  function undoSummary() {
    if (!beforeAi) return;
    setF((p) => ({ ...p, ...beforeAi }));
    setBeforeAi(null);
  }

  function validated(): Consultation | null {
    if (!f.name.trim()) {
      alert("학생 이름을 입력해 주세요.");
      return null;
    }
    return { ...f, name: f.name.trim(), id: f.id || newId(), followUpDate: f.result === "상담중" ? f.followUpDate : "" };
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (dictation.listening) dictation.stop();
    const c = validated();
    if (c) onSave(c);
  }

  function enroll() {
    if (dictation.listening) dictation.stop();
    const c = validated();
    if (c) onEnroll(c);
  }

  return (
    <Modal
      wide
      title={isNew ? "상담 등록" : `${initial.name} 상담`}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="ghost" className="mr-auto text-rose-600" onClick={onDelete}>삭제</Button>
          )}
          <Button variant="secondary" onClick={onClose}>취소</Button>
          {!f.studentId && (
            <Button variant="secondary" onClick={enroll}>입회 처리 (원생 등록)</Button>
          )}
          <Button type="submit" form="consult-form">저장</Button>
        </>
      }
    >
      <form id="consult-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="상담일">
          <input type="date" className={inputCls} value={f.date} onChange={(e) => set("date", e.target.value)} />
        </Field>
        <Field label="상담 경로">
          <select className={inputCls} value={f.channel} onChange={(e) => set("channel", e.target.value)}>
            <option value="">선택 안 함</option>
            {channelOptions.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="학생 이름" required>
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus={isNew} />
        </Field>
        <Field label="학년">
          <select className={inputCls} value={f.grade} onChange={(e) => set("grade", e.target.value)}>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="학교">
          <input className={inputCls} value={f.school} onChange={(e) => set("school", e.target.value)} />
        </Field>
        <Field label="관심 과목">
          <input className={inputCls} value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="예: 수학, 영어" />
        </Field>
        <Field label="보호자 이름">
          <input className={inputCls} value={f.parentName} onChange={(e) => set("parentName", e.target.value)} />
        </Field>
        <Field label="연락처">
          <input className={inputCls} value={f.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} placeholder="010-0000-0000" inputMode="tel" />
        </Field>
        <div className="sm:col-span-2">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">상담 내용</span>
            <div className="ml-auto flex flex-wrap gap-1.5">
              {dictation.listening ? (
                <Button size="sm" variant="danger" onClick={dictation.stop}>
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" /> 받아쓰기 멈춤
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={dictation.start}
                  disabled={!dictation.supported || aiBusy}
                  title={dictation.supported ? "말하면 상담 내용에 글자로 적힙니다" : "이 브라우저는 음성 인식을 지원하지 않습니다 (크롬·엣지 이용)"}
                >
                  🎤 말로 입력
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={runSummary}
                disabled={aiBusy || f.content.trim().length < 5}
                title="받아쓴 내용을 AI가 항목별로 정리합니다"
              >
                {aiBusy ? "요약 중…" : "✨ AI 요약"}
              </Button>
              {beforeAi && !aiBusy && (
                <Button size="sm" variant="ghost" onClick={undoSummary}>↩ 요약 전으로</Button>
              )}
            </div>
          </div>
          <textarea
            className={`${inputCls} min-h-36`}
            value={f.content}
            onChange={(e) => set("content", e.target.value)}
            placeholder="직접 적거나 🎤 말로 입력을 누르고 말해 보세요. 다 말한 뒤 ✨ AI 요약을 누르면 항목별로 정리됩니다."
          />
          {dictation.listening && (
            <p className="mt-1 text-xs text-rose-600">
              🔴 듣는 중… {dictation.interim && <span className="text-slate-400">{dictation.interim}</span>}
            </p>
          )}
          {!dictation.supported && (
            <p className="mt-1 text-xs text-slate-400">이 브라우저에서는 음성 입력을 쓸 수 없습니다. 크롬이나 엣지에서 열어 주세요.</p>
          )}
          {dictation.error && <p className="mt-1 text-xs text-rose-600">{dictation.error}</p>}
          {aiError && <p className="mt-1 text-xs text-rose-600">⚠️ {aiError}</p>}
          {beforeAi && !aiBusy && (
            <p className="mt-1 text-xs text-indigo-600">✨ AI가 정리했습니다. 내용을 확인하고 필요하면 고친 뒤 저장해 주세요.</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
          <span className="mb-2 block text-xs font-medium text-slate-600">상담 결과</span>
          {f.studentId ? (
            <p className="text-sm text-emerald-700">
              <Badge tone="green">입회</Badge> 원생으로 등록됨: <b>{enrolledName ?? "삭제된 원생"}</b>
            </p>
          ) : (
            <Segmented value={f.result} onChange={(v) => set("result", v)} options={CONSULT_RESULTS.map((r) => ({ value: r, label: r }))} />
          )}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {f.result === "상담중" && (
              <Field label="다음 연락 예정일">
                <input type="date" className={inputCls} value={f.followUpDate} onChange={(e) => set("followUpDate", e.target.value)} />
              </Field>
            )}
            <Field label={f.result === "미입회" ? "미입회 사유" : "결과 메모"} className={f.result === "상담중" ? "" : "sm:col-span-2"}>
              <input
                className={inputCls}
                value={f.resultMemo}
                onChange={(e) => set("resultMemo", e.target.value)}
                placeholder={f.result === "미입회" ? "예: 시간표 안 맞음, 비용 부담" : "예: 레벨테스트 후 결정"}
              />
            </Field>
          </div>
          {!f.studentId && f.result === "입회" && (
            <p className="mt-2 text-xs text-slate-500">💡 아래 <b>입회 처리 (원생 등록)</b>을 누르면 상담 내용이 채워진 원생 등록 창이 열립니다.</p>
          )}
        </div>
      </form>
    </Modal>
  );
}
