"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Segmented, inputCls, inputBase, tableCls, type Tone } from "@/components/ui";
import { FeeFields, FeeLabel } from "@/components/FeeModal";
import { classFeeOf, monthlyFeeOf, useStore } from "@/lib/store";
import { GRADES, STUDENT_STATUSES, type Student, type StudentStatus } from "@/lib/types";
import { formatPhone, newId, today, won } from "@/lib/utils";

const statusTone: Record<StudentStatus, Tone> = { 재원: "green", 휴원: "amber", 퇴원: "gray" };

export function blankStudent(): Student {
  return {
    id: "", name: "", grade: "중1", school: "", phone: "", parentName: "", parentPhone: "",
    classIds: [], status: "재원", enrolledAt: today(), payDay: Number(today().slice(8)),
    customFee: null, feeNote: "", memo: "",
  };
}

export function StudentsView() {
  const { data, saveStudent, removeStudent } = useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StudentStatus | "전체">("재원");
  const [classFilter, setClassFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [editing, setEditing] = useState<Student | null>(null);

  const classMap = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes]);

  const counts = useMemo(() => {
    const c: Record<StudentStatus | "전체", number> = { 전체: data.students.length, 재원: 0, 휴원: 0, 퇴원: 0 };
    data.students.forEach((s) => c[s.status]++);
    return c;
  }, [data.students]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return data.students
      .filter((s) => status === "전체" || s.status === status)
      .filter((s) => !classFilter || s.classIds.includes(classFilter))
      .filter((s) => !gradeFilter || s.grade === gradeFilter)
      .filter((s) => {
        if (!q) return true;
        if (s.name.toLowerCase().includes(q) || s.school.toLowerCase().includes(q) || s.parentName.includes(q)) return true;
        return qDigits.length >= 3 && (s.phone.replace(/\D/g, "").includes(qDigits) || s.parentPhone.replace(/\D/g, "").includes(qDigits));
      })
      .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  }, [data.students, query, status, classFilter, gradeFilter]);

  function handleDelete(s: Student) {
    const ok = confirm(
      `${s.name} 원생을 삭제할까요?\n출결·수납 기록도 함께 삭제됩니다.\n\n그만둔 원생은 삭제하지 말고 상태를 '퇴원'으로 바꾸면 기록이 남습니다.`,
    );
    if (ok) removeStudent(s.id);
  }

  return (
    <>
      <PageHeader
        title="원생 관리"
        description="원생을 등록하고 반 배정·연락처·재원 상태를 관리합니다."
        actions={<Button onClick={() => setEditing(blankStudent())}>+ 원생 등록</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={(["재원", "휴원", "퇴원", "전체"] as const).map((v) => ({ value: v, label: `${v} ${counts[v]}` }))}
        />
        <input
          className={`${inputBase} w-full max-w-xs`}
          placeholder="이름·학교·연락처 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className={inputBase} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="">모든 반</option>
          {data.classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select className={inputBase} value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
          <option value="">모든 학년</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            message={data.students.length === 0 ? "아직 등록된 원생이 없습니다." : "조건에 맞는 원생이 없습니다."}
            action={data.students.length === 0 && <Button onClick={() => setEditing(blankStudent())}>첫 원생 등록하기</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">이름</th>
                  <th className="px-4 py-3 font-medium">학년 · 학교</th>
                  <th className="px-4 py-3 font-medium">수강 반</th>
                  <th className="px-4 py-3 font-medium">학생 연락처</th>
                  <th className="px-4 py-3 font-medium">보호자</th>
                  <th className="px-4 py-3 font-medium">월 수강료</th>
                  <th className="px-4 py-3 font-medium">상태</th>
                  <th className="px-4 py-3 font-medium">등록일</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => (
                  <tr key={s.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setEditing(s)}>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                    <td className="px-4 py-3 text-slate-600">{s.grade} · {s.school || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.classIds.length === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          s.classIds.map((id) => <Badge key={id} tone="indigo">{classMap.get(id)?.name ?? "삭제된 반"}</Badge>)
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.phone || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.parentPhone || "-"}
                      {s.parentName && <div className="text-xs text-slate-400">{s.parentName}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-600"><FeeLabel student={s} fee={monthlyFeeOf(s, data.classes)} /></td>
                    <td className="px-4 py-3"><Badge tone={statusTone[s.status]}>{s.status}</Badge></td>
                    <td className="px-4 py-3 text-slate-500">{s.enrolledAt}</td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>수정</Button>
                        <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => handleDelete(s)}>삭제</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-2 text-xs text-slate-400">총 {list.length}명 · 행을 클릭하면 상세 정보를 수정할 수 있습니다.</p>

      {editing && (
        <StudentForm
          student={editing}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            saveStudent(s);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export function StudentForm({ student, onClose, onSave }: { student: Student; onClose: () => void; onSave: (s: Student) => void }) {
  const { data } = useStore();
  const [f, setF] = useState<Student>(student);
  const isNew = !student.id;
  const set = <K extends keyof Student>(key: K, value: Student[K]) => setF((prev) => ({ ...prev, [key]: value }));

  function toggleClass(id: string) {
    set("classIds", f.classIds.includes(id) ? f.classIds.filter((x) => x !== id) : [...f.classIds, id]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) {
      alert("이름을 입력해 주세요.");
      return;
    }
    onSave({ ...f, name: f.name.trim(), school: f.school.trim(), id: f.id || newId() });
  }

  return (
    <Modal
      wide
      title={isNew ? "원생 등록" : `${student.name} 정보 수정`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="student-form">{isNew ? "등록" : "저장"}</Button>
        </>
      }
    >
      <form id="student-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="이름" required>
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label="상태">
          <select className={inputCls} value={f.status} onChange={(e) => set("status", e.target.value as StudentStatus)}>
            {STUDENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="학년">
          <select className={inputCls} value={f.grade} onChange={(e) => set("grade", e.target.value)}>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="학교">
          <input className={inputCls} value={f.school} onChange={(e) => set("school", e.target.value)} placeholder="예: 새솔중" />
        </Field>
        <Field label="학생 연락처">
          <input className={inputCls} value={f.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} placeholder="010-0000-0000" inputMode="tel" />
        </Field>
        <Field label="등록일">
          <input type="date" className={inputCls} value={f.enrolledAt} onChange={(e) => set("enrolledAt", e.target.value)} />
        </Field>
        <Field label="수강료 납부일 (매월)">
          <select
            className={inputCls}
            value={f.payDay ?? ""}
            onChange={(e) => set("payDay", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">미지정</option>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>매월 {d}일{d >= 29 ? " (없는 달은 말일)" : ""}</option>
            ))}
          </select>
        </Field>
        <div className="hidden sm:block" />
        <Field label="보호자 이름">
          <input className={inputCls} value={f.parentName} onChange={(e) => set("parentName", e.target.value)} />
        </Field>
        <Field label="보호자 연락처">
          <input className={inputCls} value={f.parentPhone} onChange={(e) => set("parentPhone", formatPhone(e.target.value))} placeholder="010-0000-0000" inputMode="tel" />
        </Field>

        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-slate-600">수강 반</span>
          {data.classes.length === 0 ? (
            <p className="text-sm text-slate-400">개설된 반이 없습니다. 반(수업) 관리에서 먼저 반을 만들어 주세요.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data.classes.map((c) => {
                const on = f.classIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleClass(c.id)}
                    className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                      on ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {on ? "✓ " : ""}{c.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
          <span className="mb-2 block text-xs font-medium text-slate-600">월 수강료</span>
          <FeeFields
            baseFee={classFeeOf(f, data.classes)}
            customFee={f.customFee}
            feeNote={f.feeNote}
            onChange={(v) => setF((p) => ({ ...p, ...v }))}
          />
          <p className="mt-3 text-sm">실제 월 수강료: <b>{won(monthlyFeeOf(f, data.classes))}</b></p>
        </div>

        <Field label="메모" className="sm:col-span-2">
          <textarea className={`${inputCls} min-h-20`} value={f.memo} onChange={(e) => set("memo", e.target.value)} placeholder="상담 내용, 특이사항 등" />
        </Field>
      </form>
    </Modal>
  );
}
