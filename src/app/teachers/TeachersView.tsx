"use client";

import { useState, type FormEvent } from "react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, inputCls, tableCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Teacher } from "@/lib/types";
import { formatPhone, newId, sortDays, today } from "@/lib/utils";

function blankTeacher(): Teacher {
  return { id: "", name: "", subject: "", phone: "", hiredAt: today(), memo: "" };
}

export function TeachersView() {
  const { data, saveTeacher, removeTeacher } = useStore();
  const [editing, setEditing] = useState<Teacher | null>(null);

  const teachers = [...data.teachers].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const classesOf = (id: string) => data.classes.filter((c) => c.teacherId === id);
  const studentCount = (id: string) =>
    data.students.filter((s) => s.status === "재원" && s.classIds.some((cid) => classesOf(id).some((c) => c.id === cid))).length;

  function handleDelete(t: Teacher) {
    const n = classesOf(t.id).length;
    const msg = n
      ? `${t.name} 강사를 삭제할까요?\n담당 중인 반 ${n}개는 '강사 미지정'으로 바뀝니다.`
      : `${t.name} 강사를 삭제할까요?`;
    if (confirm(msg)) removeTeacher(t.id);
  }

  return (
    <>
      <PageHeader
        title="강사 관리"
        description="강사 정보와 담당 반을 관리합니다. 담당 반 배정은 반(수업) 관리에서 합니다."
        actions={<Button onClick={() => setEditing(blankTeacher())}>+ 강사 등록</Button>}
      />

      <Card className="overflow-hidden">
        {teachers.length === 0 ? (
          <EmptyState message="등록된 강사가 없습니다." action={<Button onClick={() => setEditing(blankTeacher())}>첫 강사 등록하기</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">이름</th>
                  <th className="px-4 py-3 font-medium">과목</th>
                  <th className="px-4 py-3 font-medium">연락처</th>
                  <th className="px-4 py-3 font-medium">담당 반</th>
                  <th className="px-4 py-3 font-medium">담당 원생</th>
                  <th className="px-4 py-3 font-medium">입사일</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => {
                  const cls = classesOf(t.id);
                  return (
                    <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setEditing(t)}>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">{t.name}</span>
                        {t.memo && <div className="text-xs text-slate-400">{t.memo}</div>}
                      </td>
                      <td className="px-4 py-3">{t.subject ? <Badge tone="indigo">{t.subject}</Badge> : "-"}</td>
                      <td className="px-4 py-3 text-slate-600">{t.phone || "-"}</td>
                      <td className="px-4 py-3">
                        {cls.length === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <ul className="space-y-0.5 text-xs text-slate-600">
                            {cls.map((c) => (
                              <li key={c.id}>
                                <span className="font-medium text-slate-700">{c.name}</span> · {sortDays(c.days).join("")} {c.startTime}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{studentCount(t.id)}명</td>
                      <td className="px-4 py-3 text-slate-500">{t.hiredAt || "-"}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="secondary" onClick={() => setEditing(t)}>수정</Button>
                          <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => handleDelete(t)}>삭제</Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <TeacherForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(t) => {
            saveTeacher(t);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function TeacherForm({ initial, onClose, onSave }: { initial: Teacher; onClose: () => void; onSave: (t: Teacher) => void }) {
  const [f, setF] = useState<Teacher>(initial);
  const isNew = !initial.id;
  const set = <K extends keyof Teacher>(key: K, value: Teacher[K]) => setF((p) => ({ ...p, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return alert("이름을 입력해 주세요.");
    onSave({ ...f, name: f.name.trim(), id: f.id || newId() });
  }

  return (
    <Modal
      title={isNew ? "강사 등록" : `${initial.name} 강사 수정`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="teacher-form">{isNew ? "등록" : "저장"}</Button>
        </>
      }
    >
      <form id="teacher-form" onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="이름" required>
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label="담당 과목">
          <input className={inputCls} value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="예: 수학" />
        </Field>
        <Field label="연락처">
          <input className={inputCls} value={f.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} placeholder="010-0000-0000" inputMode="tel" />
        </Field>
        <Field label="입사일">
          <input type="date" className={inputCls} value={f.hiredAt} onChange={(e) => set("hiredAt", e.target.value)} />
        </Field>
        <Field label="메모" className="col-span-2">
          <textarea className={`${inputCls} min-h-16`} value={f.memo} onChange={(e) => set("memo", e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
