"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FeeLabel, FeeModal } from "@/components/FeeModal";
import { Badge, Button, Card, EmptyState, PageHeader, Segmented, StatCard, inputBase, tableCls, type Tone } from "@/components/ui";
import { billingCycleOf, type BillingCycle } from "@/lib/billing";
import { monthlyFeeOf, useStore } from "@/lib/store";
import type { Payment, Student } from "@/lib/types";
import { ddayLabel, formatMonthKo, newId, today, won } from "@/lib/utils";
import { PayModal } from "../payments/PaymentsView";

type Filter = "전체" | "알림 대상" | "연체" | "수납일 미지정";

interface Row {
  s: Student;
  fee: number;
  cycle: BillingCycle | null;
}

const statusTone = { 완납: "green", 미납: "red", "청구 전": "gray" } as const satisfies Record<string, Tone>;

function ddayTone(c: BillingCycle): Tone {
  if (c.status === "완납") return "gray";
  if (c.isOverdue) return "red";
  if (c.isNotifyTarget) return "amber";
  return "blue";
}

export function PaymentsByStudentView() {
  const { data, saveStudent, savePayment, saveSettings } = useStore();
  const [filter, setFilter] = useState<Filter>("전체");
  const [query, setQuery] = useState("");
  const [paying, setPaying] = useState<{ payment: Payment; name: string } | null>(null);
  const [feeEdit, setFeeEdit] = useState<{ studentId: string; month?: string } | null>(null);
  const feeStudent = feeEdit ? data.students.find((s) => s.id === feeEdit.studentId) : undefined;
  const notifyDays = data.settings.notifyDaysBefore;
  const [daysInput, setDaysInput] = useState(String(notifyDays));
  const t = today();

  const classMap = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes]);

  const rows: Row[] = useMemo(
    () =>
      data.students
        .filter((s) => s.status === "재원")
        .map((s) => ({ s, fee: monthlyFeeOf(s, data.classes), cycle: billingCycleOf(s, data.payments, t, notifyDays) })),
    [data.students, data.classes, data.payments, t, notifyDays],
  );

  const counts = useMemo(
    () => ({
      전체: rows.length,
      "알림 대상": rows.filter((r) => r.cycle?.isNotifyTarget).length,
      연체: rows.filter((r) => r.cycle?.isOverdue).length,
      "수납일 미지정": rows.filter((r) => !r.cycle).length,
    }),
    [rows],
  );

  const shown = rows
    .filter((r) => {
      if (filter === "알림 대상") return r.cycle?.isNotifyTarget;
      if (filter === "연체") return r.cycle?.isOverdue;
      if (filter === "수납일 미지정") return !r.cycle;
      return true;
    })
    .filter((r) => {
      if (!query) return true;
      const digits = query.replace(/\D/g, "");
      return r.s.name.includes(query) || (digits.length >= 3 && r.s.parentPhone.replace(/\D/g, "").includes(digits));
    })
    // 정렬: 수납일 미지정은 맨 뒤, 나머지는 수납일이 가까운 순 (연체가 맨 위)
    .sort((a, b) => {
      if (!a.cycle || !b.cycle) return Number(!a.cycle) - Number(!b.cycle) || a.s.name.localeCompare(b.s.name, "ko");
      const done = Number(a.cycle.status === "완납") - Number(b.cycle.status === "완납");
      return done || a.cycle.dday - b.cycle.dday || a.s.name.localeCompare(b.s.name, "ko");
    });

  const targetAmount = rows.filter((r) => r.cycle?.isNotifyTarget).reduce((sum, r) => sum + (r.cycle?.payment?.amount ?? r.fee), 0);

  function applyDays() {
    const n = Math.round(Number(daysInput));
    if (!Number.isFinite(n) || n < 0 || n > 31) {
      alert("0~31 사이 숫자로 입력해 주세요.");
      setDaysInput(String(notifyDays));
      return;
    }
    saveSettings({ ...data.settings, notifyDaysBefore: n });
    setDaysInput(String(n));
  }

  function changePayDay(s: Student, value: string) {
    saveStudent({ ...s, payDay: value ? Number(value) : null });
  }

  function openPay(r: Row) {
    if (!r.cycle) return;
    const payment: Payment = r.cycle.payment ?? {
      id: newId(), studentId: r.s.id, month: r.cycle.month, amount: r.fee, paid: false, paidAt: "", method: "", memo: "",
    };
    setPaying({ payment, name: r.s.name });
  }

  function cancelPaid(p: Payment) {
    if (confirm("납부 처리를 취소하고 미납으로 되돌릴까요?")) savePayment({ ...p, paid: false, paidAt: "", method: "" });
  }

  const payssamReady = data.settings.payssamEnabled && data.settings.payssamMerchant;

  return (
    <>
      <PageHeader
        title="수납 관리(학생별)"
        description="원생마다 다른 납부일을 관리합니다. 납부일이 가까운 원생에게 수강료 납부 알림(결제 링크)을 보내기 위한 화면입니다."
      />

      {/* 알림 기준 */}
      <Card className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-800">📣 알림 기준</span>
          <span className="text-sm text-slate-600">수납일</span>
          <span className="text-sm font-semibold text-slate-800">D-</span>
          <input
            type="number"
            min={0}
            max={31}
            className={`${inputBase} w-20 text-center`}
            value={daysInput}
            onChange={(e) => setDaysInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyDays()}
            aria-label="알림 기준 일수"
          />
          <span className="text-sm text-slate-600">일 전부터 알림 대상</span>
          {String(notifyDays) !== daysInput && <Button size="sm" onClick={applyDays}>적용</Button>}
        </div>
        <p className="text-xs text-slate-500">
          예: D-{notifyDays} → 수납일까지 {notifyDays}일 이하로 남았고 아직 안 낸 원생이 알림 대상입니다. 이 값은 관리자 메뉴에서도 바꿀 수 있습니다.
        </p>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={`알림 대상 (D-${notifyDays} 이내)`} value={`${counts["알림 대상"]}명`} sub={won(targetAmount)} tone={counts["알림 대상"] ? "amber" : "gray"} />
        <StatCard label="연체 (수납일 지남)" value={`${counts.연체}명`} tone={counts.연체 ? "red" : "gray"} />
        <StatCard label="재원생" value={`${counts.전체}명`} tone="indigo" />
        <StatCard label="수납일 미지정" value={`${counts["수납일 미지정"]}명`} sub="원생별 납부일을 정해 주세요" tone={counts["수납일 미지정"] ? "blue" : "gray"} />
      </div>

      {/* 결제선생 발송 */}
      <Card className="mb-4 flex flex-wrap items-center gap-3 border-dashed p-4">
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium text-slate-800">💌 결제선생 청구서(카카오 알림톡) 발송</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {payssamReady
              ? "관리자 메뉴에 결제선생 정보가 입력되었습니다. 실제 발송은 결제선생 API 키 발급과 로그인 기능 완료 후 연결됩니다."
              : "아직 결제선생이 연결되지 않았습니다. 관리자 메뉴에서 결제선생 정보를 입력하고, API 키 발급 후 발송 기능이 연결됩니다."}
          </p>
        </div>
        <Button disabled title="결제선생 API 연동 후 사용 가능">알림 대상 {counts["알림 대상"]}명에게 발송 (준비 중)</Button>
        <Link href="/admin" className="text-sm text-indigo-600 underline">관리자 메뉴</Link>
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={(["전체", "알림 대상", "연체", "수납일 미지정"] as const).map((v) => ({ value: v, label: `${v} ${counts[v]}` }))}
        />
        <input className={`${inputBase} w-full max-w-xs`} placeholder="원생 이름·보호자 연락처 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState message="재원 중인 원생이 없습니다." />
        ) : shown.length === 0 ? (
          <EmptyState message="조건에 맞는 원생이 없습니다." />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">원생</th>
                  <th className="px-4 py-3 font-medium">보호자 연락처</th>
                  <th className="px-4 py-3 text-right font-medium">월 수강료</th>
                  <th className="px-4 py-3 font-medium">수납일 (매월)</th>
                  <th className="px-4 py-3 font-medium">이번 회차 수납일</th>
                  <th className="px-4 py-3 font-medium">D-day</th>
                  <th className="px-4 py-3 font-medium">납부 상태</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((r) => {
                  const c = r.cycle;
                  return (
                    <tr key={r.s.id} className={c?.isNotifyTarget ? "bg-amber-50/60" : c?.isOverdue ? "bg-rose-50/50" : "hover:bg-slate-50"}>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">{r.s.name}</span>{" "}
                        <span className="text-xs text-slate-400">{r.s.grade}</span>
                        <div className="max-w-56 truncate text-xs text-slate-400">
                          {r.s.classIds.map((id) => classMap.get(id)?.name).filter(Boolean).join(", ") || "수강 반 없음"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {r.s.parentPhone || <span className="text-rose-500">미등록</span>}
                        {r.s.parentName && <div className="text-xs text-slate-400">{r.s.parentName}</div>}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        <button
                          type="button"
                          onClick={() => setFeeEdit({ studentId: r.s.id, month: c?.month })}
                          className="rounded px-1 text-right hover:bg-indigo-50 hover:text-indigo-700"
                          title="눌러서 이 원생의 월 수강료 변경 (프로모션·할인)"
                        >
                          <FeeLabel student={r.s} fee={r.fee} /> <span className="text-xs text-slate-300">✎</span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          className={`${inputBase} py-1`}
                          value={r.s.payDay ?? ""}
                          onChange={(e) => changePayDay(r.s, e.target.value)}
                          aria-label={`${r.s.name} 수납일`}
                        >
                          <option value="">미지정</option>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>{d}일</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {c ? (
                          <>
                            {c.due}
                            <div className="text-xs text-slate-400">{formatMonthKo(c.month)}분</div>
                          </>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c ? (
                          <div className="flex items-center gap-1.5">
                            <Badge tone={ddayTone(c)}>{ddayLabel(c.dday)}</Badge>
                            {c.isNotifyTarget && <span title="알림 대상">🔔</span>}
                          </div>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c ? (
                          <>
                            <Badge tone={statusTone[c.status]}>{c.status}</Badge>
                            {c.payment?.paid && <div className="mt-0.5 text-xs text-slate-400">{c.payment.paidAt} · {c.payment.method}</div>}
                          </>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {c && c.payment?.paid && (
                            <Button size="sm" variant="secondary" onClick={() => cancelPaid(c.payment!)}>납부 취소</Button>
                          )}
                          {c && !c.payment?.paid && (
                            <Button size="sm" onClick={() => openPay(r)}>납부 처리</Button>
                          )}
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
      <p className="mt-2 text-xs text-slate-400">
        🔔 노란 줄 = 알림 대상 · 빨간 줄 = 수납일 지남(연체). 납부 처리한 내역은 &lsquo;수납 관리(월별)&rsquo;에도 똑같이 보입니다.
      </p>

      {feeStudent && <FeeModal student={feeStudent} billMonth={feeEdit?.month} onClose={() => setFeeEdit(null)} />}
      {paying && (
        <PayModal
          payment={paying.payment}
          studentName={paying.name}
          onClose={() => setPaying(null)}
          onSave={(p) => {
            savePayment(p);
            setPaying(null);
          }}
        />
      )}
    </>
  );
}
