"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Segmented, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { WEEKDAYS, type ClassRoom } from "@/lib/types";
import { newId, sortDays, won } from "@/lib/utils";
import { ClassDetail } from "./ClassDetail";

function blankClass(): ClassRoom {
  return { id: "", name: "", subject: "", teacherId: "", days: [], startTime: "16:00", endTime: "17:30", fee: 200000, memo: "" };
}

export function ClassesView() {
  const { data, saveClass, removeClass } = useStore();
  const [view, setView] = useState<"list" | "timetable">("list");
  const [editing, setEditing] = useState<ClassRoom | null>(null);
  const [managing, setManaging] = useState<ClassRoom | null>(null);
  const [opened, setOpened] = useState<string | null>(null);

  const teacherName = (id: string) => data.teachers.find((t) => t.id === id)?.name;

  const classes = useMemo(
    () =>
      [...data.classes]
        .sort((a, b) => a.name.localeCompare(b.name, "ko"))
        .map((c) => ({
          c,
          members: data.students.filter((s) => s.classIds.includes(c.id) && s.status !== "퇴원"),
        })),
    [data.classes, data.students],
  );

  function handleDelete(c: ClassRoom) {
    if (confirm(`'${c.name}' 반을 삭제할까요?\n수강생의 반 배정과 이 반의 출결 기록이 함께 삭제됩니다.`)) removeClass(c.id);
  }

  if (opened) return <ClassDetail classId={opened} onBack={() => setOpened(null)} />;

  return (
    <>
      <PageHeader
        title="반(수업) 관리"
        description="반을 개설하고 수강생을 배정합니다. 반을 누르면 수강생별 수업일지를 쓸 수 있습니다."
        actions={<Button onClick={() => setEditing(blankClass())}>+ 반 개설</Button>}
      />

      <div className="mb-4">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: "반 목록" },
            { value: "timetable", label: "주간 시간표" },
          ]}
        />
      </div>

      {classes.length === 0 ? (
        <Card>
          <EmptyState message="개설된 반이 없습니다." action={<Button onClick={() => setEditing(blankClass())}>첫 반 개설하기</Button>} />
        </Card>
      ) : view === "list" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map(({ c, members }) => (
            <Card key={c.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button type="button" onClick={() => setOpened(c.id)} className="text-left font-semibold text-slate-900 hover:text-indigo-600 hover:underline">
                    {c.name}
                  </button>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {teacherName(c.teacherId) ? `${teacherName(c.teacherId)} 강사` : <span className="text-amber-600">강사 미지정</span>}
                  </p>
                </div>
                {c.subject && <Badge tone="indigo">{c.subject}</Badge>}
              </div>
              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">요일</dt><dd>{c.days.length ? sortDays(c.days).join(" · ") : "-"}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">시간</dt><dd>{c.startTime} ~ {c.endTime}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">월 수강료</dt><dd>{won(c.fee)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">수강생</dt><dd className="font-semibold">{members.length}명</dd></div>
              </dl>
              {members.length > 0 && (
                <p className="mt-3 line-clamp-2 text-xs text-slate-500">{members.map((s) => s.name).join(", ")}</p>
              )}
              {c.memo && <p className="mt-2 text-xs text-slate-400">📝 {c.memo}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Button size="sm" onClick={() => setOpened(c.id)}>✍️ 수업일지</Button>
                <Button size="sm" variant="secondary" onClick={() => setManaging(c)}>수강생 관리</Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>수정</Button>
                <Button size="sm" variant="ghost" className="ml-auto text-rose-600" onClick={() => handleDelete(c)}>삭제</Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Timetable classes={data.classes} teacherName={teacherName} onClick={setEditing} />
      )}

      {editing && (
        <ClassForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(c) => {
            saveClass(c);
            setEditing(null);
          }}
        />
      )}
      {managing && <MembersModal cls={managing} onClose={() => setManaging(null)} />}
    </>
  );
}

function Timetable({
  classes, teacherName, onClick,
}: { classes: ClassRoom[]; teacherName: (id: string) => string | undefined; onClick: (c: ClassRoom) => void }) {
  return (
    <Card className="overflow-x-auto">
      <div className="grid min-w-[840px] grid-cols-7 divide-x divide-slate-100">
        {WEEKDAYS.map((d) => {
          const list = classes.filter((c) => c.days.includes(d)).sort((a, b) => a.startTime.localeCompare(b.startTime));
          return (
            <div key={d} className="min-h-64">
              <div className={`border-b border-slate-100 py-2 text-center text-sm font-semibold ${d === "토" ? "text-sky-600" : d === "일" ? "text-rose-600" : "text-slate-700"}`}>
                {d}
              </div>
              <div className="space-y-2 p-2">
                {list.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onClick(c)}
                    className="w-full rounded-lg border border-indigo-100 bg-indigo-50 p-2 text-left text-xs transition hover:border-indigo-300"
                  >
                    <p className="font-semibold text-indigo-800">{c.startTime}~{c.endTime}</p>
                    <p className="mt-0.5 text-slate-700">{c.name}</p>
                    <p className="text-slate-500">{teacherName(c.teacherId) ?? "강사 미지정"}</p>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ClassForm({ initial, onClose, onSave }: { initial: ClassRoom; onClose: () => void; onSave: (c: ClassRoom) => void }) {
  const { data } = useStore();
  const [f, setF] = useState<ClassRoom>(initial);
  const isNew = !initial.id;
  const set = <K extends keyof ClassRoom>(key: K, value: ClassRoom[K]) => setF((p) => ({ ...p, [key]: value }));

  function toggleDay(d: string) {
    set("days", f.days.includes(d) ? f.days.filter((x) => x !== d) : sortDays([...f.days, d]));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return alert("반 이름을 입력해 주세요.");
    if (f.days.length === 0) return alert("수업 요일을 하나 이상 선택해 주세요.");
    if (f.startTime >= f.endTime) return alert("종료 시간은 시작 시간보다 늦어야 합니다.");
    onSave({ ...f, name: f.name.trim(), id: f.id || newId() });
  }

  return (
    <Modal
      title={isNew ? "반 개설" : `${initial.name} 수정`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="class-form">{isNew ? "개설" : "저장"}</Button>
        </>
      }
    >
      <form id="class-form" onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="반 이름" required className="col-span-2">
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="예: 중등 수학 심화반" autoFocus />
        </Field>
        <Field label="과목">
          <input className={inputCls} value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="예: 수학" />
        </Field>
        <Field label="담당 강사">
          <select className={inputCls} value={f.teacherId} onChange={(e) => set("teacherId", e.target.value)}>
            <option value="">미지정</option>
            {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>)}
          </select>
        </Field>
        <div className="col-span-2">
          <span className="mb-1 block text-xs font-medium text-slate-600">수업 요일 <span className="text-rose-500">*</span></span>
          <div className="flex gap-1.5">
            {WEEKDAYS.map((d) => {
              const on = f.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`h-9 w-9 rounded-full text-sm font-medium transition ${on ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="시작 시간">
          <input type="time" className={inputCls} value={f.startTime} onChange={(e) => set("startTime", e.target.value)} />
        </Field>
        <Field label="종료 시간">
          <input type="time" className={inputCls} value={f.endTime} onChange={(e) => set("endTime", e.target.value)} />
        </Field>
        <Field label="월 수강료 (원)" className="col-span-2">
          <input
            type="number" min={0} step={10000} className={inputCls}
            value={f.fee} onChange={(e) => set("fee", Math.max(0, Number(e.target.value) || 0))}
          />
          <span className="mt-1 block text-xs text-slate-500">{won(f.fee)}</span>
        </Field>
        <Field label="메모" className="col-span-2">
          <textarea className={`${inputCls} min-h-16`} value={f.memo} onChange={(e) => set("memo", e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}

function MembersModal({ cls, onClose }: { cls: ClassRoom; onClose: () => void }) {
  const { data, setClassStudents } = useStore();
  const candidates = data.students
    .filter((s) => s.status !== "퇴원")
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const [selected, setSelected] = useState<string[]>(candidates.filter((s) => s.classIds.includes(cls.id)).map((s) => s.id));
  const [query, setQuery] = useState("");

  const shown = candidates.filter((s) => !query || s.name.includes(query) || s.school.includes(query) || s.grade.includes(query));
  const toggle = (id: string) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Modal
      title={`${cls.name} 수강생 관리`}
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto self-center text-sm text-slate-500">{selected.length}명 선택</span>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button
            onClick={() => {
              setClassStudents(cls.id, selected);
              onClose();
            }}
          >
            저장
          </Button>
        </>
      }
    >
      <input className={`${inputCls} mb-3`} placeholder="이름·학교·학년 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length === 0 ? (
        <EmptyState message="원생이 없습니다. 원생 관리에서 먼저 등록해 주세요." />
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {shown.map((s) => (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
                <span className="font-medium">{s.name}</span>
                <span className="text-slate-400">{s.grade} · {s.school}</span>
                {s.status === "휴원" && <Badge tone="amber">휴원</Badge>}
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
