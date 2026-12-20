"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardTitle, EmptyState, StatCard, inputCls } from "@/components/ui";
import { MENUS } from "@/lib/menus";
import { useStore } from "@/lib/store";
import { formatDateKo, formatMonthKo, thisMonth, today, weekdayOf, won } from "@/lib/utils";

export function DashboardView() {
  const { data, addNotice, removeNotice } = useStore();
  const [notice, setNotice] = useState("");

  const t = today();
  const wd = weekdayOf(t);
  const month = thisMonth();

  const stats = useMemo(() => {
    const active = data.students.filter((s) => s.status === "재원");
    const paused = data.students.filter((s) => s.status === "휴원").length;
    const teacherName = (id: string) => data.teachers.find((x) => x.id === id)?.name ?? "미지정";

    const todayClasses = data.classes
      .filter((c) => c.days.includes(wd))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((c) => {
        const total = active.filter((s) => s.classIds.includes(c.id)).length;
        const records = data.attendance.filter((a) => a.date === t && a.classId === c.id);
        return {
          c, total, teacher: teacherName(c.teacherId),
          checked: records.length,
          absent: records.filter((r) => r.status === "결석").length,
        };
      });
    const expected = todayClasses.reduce((s, x) => s + x.total, 0);
    const checked = todayClasses.reduce((s, x) => s + x.checked, 0);

    const monthPays = data.payments.filter((p) => p.month === month);
    const unpaid = monthPays.filter((p) => !p.paid);
    const unpaidList = unpaid
      .map((p) => ({ p, s: data.students.find((s) => s.id === p.studentId) }))
      .filter((x) => x.s)
      .sort((a, b) => b.p.amount - a.p.amount);

    const recent = [...data.students].sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt)).slice(0, 5);

    return {
      activeCount: active.length, paused, todayClasses, expected, checked,
      billed: monthPays.reduce((s, p) => s + p.amount, 0),
      unpaidCount: unpaid.length,
      unpaidAmount: unpaid.reduce((s, p) => s + p.amount, 0),
      unpaidList, recent,
    };
  }, [data, t, wd, month]);

  function submitNotice(e: FormEvent) {
    e.preventDefault();
    if (!notice.trim()) return;
    addNotice(notice.trim());
    setNotice("");
  }

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-slate-500">{formatDateKo(t)}</p>
        <h1 className="text-2xl font-bold text-slate-900">원장님, 안녕하세요 👋</h1>
      </div>

      {/* 요약 숫자 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="재원생" value={`${stats.activeCount}명`} sub={`휴원 ${stats.paused}명`} tone="indigo" />
        <StatCard label="오늘 수업" value={`${stats.todayClasses.length}개 반`} sub={`${wd}요일`} tone="blue" />
        <StatCard
          label="오늘 출결 체크"
          value={`${stats.checked} / ${stats.expected}`}
          sub={stats.expected === 0 ? "오늘 수업 없음" : stats.checked >= stats.expected ? "모두 체크 완료" : `${stats.expected - stats.checked}명 미체크`}
          tone="green"
        />
        <StatCard
          label={`${formatMonthKo(month)} 미납`}
          value={`${stats.unpaidCount}명`}
          sub={won(stats.unpaidAmount)}
          tone={stats.unpaidCount ? "red" : "gray"}
        />
      </div>

      {/* 바로가기 메뉴 */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {MENUS.filter((m) => m.href !== "/").map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div className="text-2xl">{m.icon}</div>
            <div className="mt-2 font-semibold text-slate-800 group-hover:text-indigo-700">{m.label}</div>
            <div className="mt-0.5 text-xs text-slate-500">{m.desc}</div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* 오늘 수업 */}
        <Card className="lg:col-span-2">
          <CardTitle action={<Link href="/classes" className="text-sm text-indigo-600 hover:underline">전체 시간표</Link>}>
            오늘 수업
          </CardTitle>
          {stats.todayClasses.length === 0 ? (
            <EmptyState message={`오늘(${wd}요일)은 예정된 수업이 없습니다.`} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.todayClasses.map(({ c, total, checked, absent, teacher }) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="w-28 text-sm font-medium text-slate-500">{c.startTime}~{c.endTime}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-500">{teacher} 강사 · {total}명</p>
                  </div>
                  {checked === 0 ? (
                    <Badge tone="amber">출결 미체크</Badge>
                  ) : checked < total ? (
                    <Badge tone="blue">{checked}/{total} 체크</Badge>
                  ) : (
                    <Badge tone="green">체크 완료{absent ? ` · 결석 ${absent}` : ""}</Badge>
                  )}
                  <Link
                    href={`/attendance?date=${t}&classId=${c.id}`}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    출결 체크
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 공지사항 */}
        <Card>
          <CardTitle>공지·메모</CardTitle>
          <form onSubmit={submitNotice} className="flex gap-2 px-5 pt-4">
            <input className={inputCls} placeholder="공지나 메모를 입력하세요" value={notice} onChange={(e) => setNotice(e.target.value)} />
            <Button type="submit" disabled={!notice.trim()}>등록</Button>
          </form>
          {data.notices.length === 0 ? (
            <EmptyState message="등록된 공지가 없습니다." />
          ) : (
            <ul className="space-y-2 p-5">
              {[...data.notices].sort((a, b) => b.date.localeCompare(a.date)).map((n) => (
                <li key={n.id} className="group flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <div className="flex-1">
                    <p className="text-slate-700">{n.content}</p>
                    <p className="text-xs text-slate-400">{n.date}</p>
                  </div>
                  <button type="button" onClick={() => removeNotice(n.id)} className="text-slate-300 hover:text-rose-500" aria-label="공지 삭제">
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 미납 */}
        <Card className="lg:col-span-2">
          <CardTitle action={<Link href="/payments" className="text-sm text-indigo-600 hover:underline">수납 관리</Link>}>
            {formatMonthKo(month)} 미납 원생
          </CardTitle>
          {stats.unpaidList.length === 0 ? (
            <EmptyState message={stats.billed === 0 ? "이번 달 청구서가 아직 없습니다. 수납 관리에서 청구서를 만들어 주세요." : "미납 원생이 없습니다. 🎉"} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.unpaidList.slice(0, 6).map(({ p, s }) => (
                <li key={p.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="font-medium text-slate-800">{s!.name} <span className="font-normal text-slate-400">{s!.grade}</span></span>
                  <span className="flex items-center gap-3">
                    <span className="text-slate-500">{s!.parentPhone}</span>
                    <span className="font-semibold text-rose-600">{won(p.amount)}</span>
                  </span>
                </li>
              ))}
              {stats.unpaidList.length > 6 && (
                <li className="px-5 py-2 text-center text-xs text-slate-400">외 {stats.unpaidList.length - 6}명</li>
              )}
            </ul>
          )}
        </Card>

        {/* 최근 등록 */}
        <Card>
          <CardTitle action={<Link href="/students" className="text-sm text-indigo-600 hover:underline">원생 관리</Link>}>
            최근 등록 원생
          </CardTitle>
          {stats.recent.length === 0 ? (
            <EmptyState message="등록된 원생이 없습니다." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recent.map((s) => (
                <li key={s.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="font-medium text-slate-800">{s.name} <span className="font-normal text-slate-400">{s.grade} · {s.school}</span></span>
                  <span className="text-xs text-slate-400">{s.enrolledAt}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
