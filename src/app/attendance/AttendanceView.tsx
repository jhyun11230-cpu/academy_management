"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Button, Card, CardTitle, EmptyState, PageHeader, inputBase, tableCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { ATTENDANCE_STATUSES, type AttendanceStatus } from "@/lib/types";
import { addDays, formatDateKo, formatMonthKo, today, weekdayOf } from "@/lib/utils";

const statusStyle: Record<AttendanceStatus, { on: string; text: string }> = {
  출석: { on: "bg-emerald-600 text-white border-emerald-600", text: "text-emerald-700" },
  지각: { on: "bg-amber-500 text-white border-amber-500", text: "text-amber-700" },
  조퇴: { on: "bg-sky-500 text-white border-sky-500", text: "text-sky-700" },
  결석: { on: "bg-rose-600 text-white border-rose-600", text: "text-rose-700" },
};

export function AttendanceView() {
  const params = useSearchParams();
  const { data, setAttendance, setAttendanceAll } = useStore();
  const [date, setDate] = useState(params.get("date") || today());
  const [classId, setClassId] = useState(params.get("classId") || "");
  const [showAll, setShowAll] = useState(false);

  const wd = weekdayOf(date);
  const isToday = date === today();

  const classes = useMemo(
    () =>
      data.classes
        .filter((c) => showAll || c.days.includes(wd) || c.id === classId)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [data.classes, showAll, wd, classId],
  );
  const selected = classes.find((c) => c.id === classId) ?? classes[0] ?? null;

  const members = useMemo(
    () =>
      selected
        ? data.students
            .filter((s) => s.status === "재원" && s.classIds.includes(selected.id))
            .sort((a, b) => a.name.localeCompare(b.name, "ko"))
        : [],
    [data.students, selected],
  );

  const todayRecords = useMemo(() => {
    const m = new Map<string, AttendanceStatus>();
    if (selected) {
      data.attendance
        .filter((a) => a.date === date && a.classId === selected.id)
        .forEach((a) => m.set(a.studentId, a.status));
    }
    return m;
  }, [data.attendance, date, selected]);

  const month = date.slice(0, 7);
  const monthly = useMemo(() => {
    if (!selected) return [];
    const recs = data.attendance.filter((a) => a.classId === selected.id && a.date.startsWith(month));
    return members.map((s) => {
      const mine = recs.filter((r) => r.studentId === s.id);
      const count = (st: AttendanceStatus) => mine.filter((r) => r.status === st).length;
      return { s, 출석: count("출석"), 지각: count("지각"), 조퇴: count("조퇴"), 결석: count("결석"), total: mine.length };
    });
  }, [data.attendance, selected, members, month]);

  const summary = ATTENDANCE_STATUSES.map((st) => ({
    st,
    n: members.filter((s) => todayRecords.get(s.id) === st).length,
  }));
  const unchecked = members.filter((s) => !todayRecords.has(s.id)).length;

  function classProgress(id: string) {
    const total = data.students.filter((s) => s.status === "재원" && s.classIds.includes(id)).length;
    const done = data.attendance.filter((a) => a.date === date && a.classId === id).length;
    return { total, done };
  }

  return (
    <>
      <PageHeader title="출결 관리" description="날짜와 반을 선택하고 원생별 출결을 체크합니다. 같은 버튼을 다시 누르면 취소됩니다." />

      {/* 날짜 선택 */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setDate(addDays(date, -1))}>◀ 이전</Button>
        <input type="date" className={inputBase} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <Button variant="secondary" onClick={() => setDate(addDays(date, 1))}>다음 ▶</Button>
        {!isToday && <Button variant="ghost" onClick={() => setDate(today())}>오늘로</Button>}
        <span className="ml-2 font-semibold text-slate-700">{formatDateKo(date)}</span>
        {isToday && <Badge tone="indigo">오늘</Badge>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* 반 목록 */}
        <Card className="h-fit">
          <CardTitle
            action={
              <label className="flex items-center gap-1 text-xs text-slate-500">
                <input type="checkbox" className="accent-indigo-600" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
                모든 반
              </label>
            }
          >
            {showAll ? "전체 반" : `${wd}요일 수업`}
          </CardTitle>
          {classes.length === 0 ? (
            <EmptyState message={`${wd}요일에는 수업이 없습니다. '모든 반'을 체크하면 다른 반도 볼 수 있습니다.`} />
          ) : (
            <ul className="p-2">
              {classes.map((c) => {
                const { total, done } = classProgress(c.id);
                const active = selected?.id === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setClassId(c.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                        active ? "bg-indigo-50 text-indigo-800" : "hover:bg-slate-50"
                      }`}
                    >
                      <span>
                        <span className="block font-medium">{c.name}</span>
                        <span className="text-xs text-slate-500">{c.startTime}~{c.endTime}</span>
                      </span>
                      <span className={`text-xs ${total > 0 && done >= total ? "text-emerald-600" : "text-slate-400"}`}>
                        {done}/{total}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* 출결 체크 */}
        <div className="space-y-6">
          {!selected ? (
            <Card><EmptyState message="반을 선택해 주세요." /></Card>
          ) : (
            <>
              <Card>
                <CardTitle
                  action={
                    members.length > 0 && (
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => setAttendanceAll(date, selected.id, members.map((s) => s.id), "출석")}>전원 출석</Button>
                        <Button size="sm" variant="ghost" onClick={() => setAttendanceAll(date, selected.id, members.map((s) => s.id), null)}>초기화</Button>
                      </div>
                    )
                  }
                >
                  {selected.name} <span className="text-sm font-normal text-slate-500">{selected.startTime}~{selected.endTime}</span>
                </CardTitle>

                <div className="flex flex-wrap gap-3 border-b border-slate-100 px-5 py-3 text-sm">
                  {summary.map(({ st, n }) => (
                    <span key={st} className={statusStyle[st].text}>{st} <b>{n}</b></span>
                  ))}
                  <span className="text-slate-400">미체크 <b>{unchecked}</b></span>
                </div>

                {members.length === 0 ? (
                  <EmptyState message="이 반에 재원 중인 수강생이 없습니다. 반(수업) 관리에서 수강생을 배정해 주세요." />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {members.map((s) => {
                      const cur = todayRecords.get(s.id);
                      return (
                        <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                          <div className="min-w-28 flex-1">
                            <p className="font-medium text-slate-800">{s.name}</p>
                            <p className="text-xs text-slate-400">{s.grade} · {s.school}</p>
                          </div>
                          <div className="flex gap-1.5">
                            {ATTENDANCE_STATUSES.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setAttendance(date, selected.id, s.id, cur === st ? null : st)}
                                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                                  cur === st ? statusStyle[st].on : "border-slate-200 text-slate-500 hover:bg-slate-50"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              {members.length > 0 && (
                <Card>
                  <CardTitle>{formatMonthKo(month)} 출결 현황 · {selected.name}</CardTitle>
                  <div className="overflow-x-auto">
                    <table className={tableCls}>
                      <thead className="bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">이름</th>
                          {ATTENDANCE_STATUSES.map((st) => <th key={st} className="px-4 py-2 font-medium">{st}</th>)}
                          <th className="px-4 py-2 font-medium">출석률</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-center">
                        {monthly.map((r) => (
                          <tr key={r.s.id}>
                            <td className="px-4 py-2 text-left font-medium">{r.s.name}</td>
                            <td className="px-4 py-2">{r.출석}</td>
                            <td className="px-4 py-2">{r.지각}</td>
                            <td className="px-4 py-2">{r.조퇴}</td>
                            <td className={`px-4 py-2 ${r.결석 ? "font-semibold text-rose-600" : ""}`}>{r.결석}</td>
                            <td className="px-4 py-2">
                              {r.total ? `${Math.round(((r.total - r.결석) / r.total) * 100)}%` : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
