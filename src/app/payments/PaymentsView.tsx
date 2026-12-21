"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Segmented, StatCard, inputCls, inputBase, tableCls } from "@/components/ui";
import { FeeModal } from "@/components/FeeModal";
import { monthlyFeeOf, useStore } from "@/lib/store";
import { PAY_METHODS, type Payment, type PayMethod } from "@/lib/types";
import { addMonths, formatMonthKo, newId, thisMonth, today, won } from "@/lib/utils";

type Filter = "전체" | "미납" | "완납";

export function PaymentsView() {
  const { data, savePayment, removePayment, createMonthlyBills } = useStore();
  const [month, setMonth] = useState(thisMonth());
  const [filter, setFilter] = useState<Filter>("전체");
  const [query, setQuery] = useState("");
  const [paying, setPaying] = useState<Payment | null>(null);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [feeStudentId, setFeeStudentId] = useState<string | null>(null);
  const feeStudent = feeStudentId ? data.students.find((s) => s.id === feeStudentId) : undefined;

  const studentMap = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);
  const classMap = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes]);

  const monthRows = useMemo(
    () =>
      data.payments
        .filter((p) => p.month === month)
        .map((p) => ({ p, s: studentMap.get(p.studentId) }))
        .filter((r): r is { p: Payment; s: NonNullable<typeof r.s> } => !!r.s),
    [data.payments, month, studentMap],
  );

  const stats = useMemo(() => {
    const billed = monthRows.reduce((sum, r) => sum + r.p.amount, 0);
    const paid = monthRows.filter((r) => r.p.paid).reduce((sum, r) => sum + r.p.amount, 0);
    const unpaidCount = monthRows.filter((r) => !r.p.paid).length;
    return { billed, paid, unpaid: billed - paid, unpaidCount, paidCount: monthRows.length - unpaidCount };
  }, [monthRows]);

  const rows = monthRows
    .filter((r) => filter === "전체" || (filter === "완납" ? r.p.paid : !r.p.paid))
    .filter((r) => !query || r.s.name.includes(query))
    .sort((a, b) => Number(a.p.paid) - Number(b.p.paid) || a.s.name.localeCompare(b.s.name, "ko"));

  const notBilled = data.students.filter(
    (s) => s.status === "재원" && monthlyFeeOf(s, data.classes) > 0 && !monthRows.some((r) => r.s.id === s.id),
  ).length;

  function handleCreateBills() {
    const n = createMonthlyBills(month);
    alert(n ? `${formatMonthKo(month)} 청구서 ${n}건을 만들었습니다.` : "새로 만들 청구서가 없습니다. (재원생 모두 청구 완료)");
  }

  function cancelPaid(p: Payment) {
    if (confirm("납부 처리를 취소하고 미납으로 되돌릴까요?")) savePayment({ ...p, paid: false, paidAt: "", method: "" });
  }

  function handleDelete(p: Payment, name: string) {
    if (confirm(`${name} 원생의 ${formatMonthKo(p.month)} 청구서를 삭제할까요?`)) removePayment(p.id);
  }

  return (
    <>
      <PageHeader
        title="수납 관리(월별)"
        description="월별 수강료 청구서를 한 번에 만들고 납부 여부를 관리합니다. 학생마다 납부일이 다르면 '수납 관리(학생별)'을 이용하세요."
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing({ id: "", studentId: "", month, amount: 0, paid: false, paidAt: "", method: "", memo: "" })}>
              + 개별 청구
            </Button>
            <Button onClick={handleCreateBills}>{formatMonthKo(month)} 청구서 일괄 생성</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setMonth(addMonths(month, -1))}>◀</Button>
        <input type="month" className={inputBase} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <Button variant="secondary" onClick={() => setMonth(addMonths(month, 1))}>▶</Button>
        {month !== thisMonth() && <Button variant="ghost" onClick={() => setMonth(thisMonth())}>이번 달</Button>}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="청구 총액" value={won(stats.billed)} sub={`${monthRows.length}건`} tone="indigo" />
        <StatCard label="납부 완료" value={won(stats.paid)} sub={`${stats.paidCount}명`} tone="green" />
        <StatCard label="미납" value={won(stats.unpaid)} sub={`${stats.unpaidCount}명`} tone={stats.unpaidCount ? "red" : "gray"} />
        <StatCard
          label="수납률"
          value={stats.billed ? `${Math.round((stats.paid / stats.billed) * 100)}%` : "-"}
          sub={notBilled ? `청구 안 된 재원생 ${notBilled}명` : "재원생 모두 청구됨"}
          tone="blue"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "전체", label: `전체 ${monthRows.length}` },
            { value: "미납", label: `미납 ${stats.unpaidCount}` },
            { value: "완납", label: `완납 ${stats.paidCount}` },
          ]}
        />
        <input className={`${inputBase} w-full max-w-xs`} placeholder="원생 이름 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <Card className="overflow-hidden">
        {monthRows.length === 0 ? (
          <EmptyState
            message={`${formatMonthKo(month)} 청구서가 없습니다. 재원생 수강료로 청구서를 한 번에 만들 수 있습니다.`}
            action={<Button onClick={handleCreateBills}>청구서 일괄 생성</Button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState message="조건에 맞는 청구서가 없습니다." />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">원생</th>
                  <th className="px-4 py-3 font-medium">수강 반</th>
                  <th className="px-4 py-3 font-medium">보호자 연락처</th>
                  <th className="px-4 py-3 text-right font-medium">청구액</th>
                  <th className="px-4 py-3 font-medium">상태</th>
                  <th className="px-4 py-3 font-medium">납부일 · 방법</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ p, s }) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-900">{s.name}</span>{" "}
                      <span className="text-xs text-slate-400">{s.grade}</span>
                      {s.customFee !== null && (
                        <span className="ml-1 rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-medium text-indigo-700" title={s.feeNote}>수강료 조정</span>
                      )}
                      {p.memo && <div className="text-xs text-slate-400">📝 {p.memo}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {s.classIds.map((id) => classMap.get(id)?.name).filter(Boolean).join(", ") || "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.parentPhone || "-"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{won(p.amount)}</td>
                    <td className="px-4 py-3">{p.paid ? <Badge tone="green">완납</Badge> : <Badge tone="red">미납</Badge>}</td>
                    <td className="px-4 py-3 text-slate-500">{p.paid ? `${p.paidAt} · ${p.method}` : "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {p.paid ? (
                          <Button size="sm" variant="secondary" onClick={() => cancelPaid(p)}>납부 취소</Button>
                        ) : (
                          <Button size="sm" onClick={() => setPaying(p)}>납부 처리</Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>청구서 수정</Button>
                        <Button size="sm" variant="secondary" onClick={() => setFeeStudentId(s.id)} title="이 원생의 매월 수강료(프로모션·할인)를 바꿉니다">
                          수강료
                        </Button>
                        <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => handleDelete(p, s.name)}>삭제</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {paying && (
        <PayModal
          payment={paying}
          studentName={studentMap.get(paying.studentId)?.name ?? ""}
          onClose={() => setPaying(null)}
          onSave={(p) => {
            savePayment(p);
            setPaying(null);
          }}
        />
      )}
      {feeStudent && <FeeModal student={feeStudent} billMonth={month} onClose={() => setFeeStudentId(null)} />}
      {editing && (
        <BillModal
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            savePayment(p);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export function PayModal({ payment, studentName, onClose, onSave }: { payment: Payment; studentName: string; onClose: () => void; onSave: (p: Payment) => void }) {
  const [method, setMethod] = useState<PayMethod>("카드");
  const [paidAt, setPaidAt] = useState(today());
  const [amount, setAmount] = useState(payment.amount);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({ ...payment, paid: true, method, paidAt, amount });
  }

  return (
    <Modal
      title={`${studentName} · ${formatMonthKo(payment.month)} 납부 처리`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="pay-form">납부 완료</Button>
        </>
      }
    >
      <form id="pay-form" onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-600">결제 방법</span>
          <Segmented value={method} onChange={setMethod} options={PAY_METHODS.map((m) => ({ value: m, label: m }))} />
        </div>
        <Field label="납부일">
          <input type="date" className={inputCls} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
        </Field>
        <Field label="납부 금액 (원)">
          <input type="number" min={0} step={1000} className={inputCls} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} />
          <span className="mt-1 block text-xs text-slate-500">{won(amount)}</span>
        </Field>
      </form>
    </Modal>
  );
}

function BillModal({ initial, onClose, onSave }: { initial: Payment; onClose: () => void; onSave: (p: Payment) => void }) {
  const { data } = useStore();
  const [f, setF] = useState<Payment>(initial);
  const isNew = !initial.id;

  const billedIds = new Set(data.payments.filter((p) => p.month === f.month && p.id !== initial.id).map((p) => p.studentId));
  const choices = data.students
    .filter((s) => s.status !== "퇴원" && !billedIds.has(s.id))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

  function pickStudent(id: string) {
    const s = data.students.find((x) => x.id === id);
    setF((p) => ({ ...p, studentId: id, amount: s ? monthlyFeeOf(s, data.classes) : p.amount }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.studentId) return alert("원생을 선택해 주세요.");
    onSave({ ...f, id: f.id || newId() });
  }

  const name = data.students.find((s) => s.id === f.studentId)?.name;

  return (
    <Modal
      title={isNew ? `${formatMonthKo(f.month)} 개별 청구` : `${name} · ${formatMonthKo(f.month)} 청구서 수정`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="bill-form">저장</Button>
        </>
      }
    >
      <form id="bill-form" onSubmit={submit} className="space-y-4">
        {isNew && (
          <Field label="원생" required>
            <select className={inputCls} value={f.studentId} onChange={(e) => pickStudent(e.target.value)}>
              <option value="">선택하세요</option>
              {choices.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.grade} · {s.status})</option>)}
            </select>
            {choices.length === 0 && <span className="mt-1 block text-xs text-slate-500">이번 달 청구서가 없는 원생이 없습니다.</span>}
          </Field>
        )}
        <Field label="청구 금액 (원)">
          <input type="number" min={0} step={1000} className={inputCls} value={f.amount} onChange={(e) => setF((p) => ({ ...p, amount: Math.max(0, Number(e.target.value) || 0) }))} />
          <span className="mt-1 block text-xs text-slate-500">{won(f.amount)} · 교재비·할인 등은 금액을 직접 조정하고 메모에 남겨 주세요.</span>
        </Field>
        <Field label="메모">
          <input className={inputCls} value={f.memo} onChange={(e) => setF((p) => ({ ...p, memo: e.target.value }))} placeholder="예: 형제 할인 10%" />
        </Field>
      </form>
    </Modal>
  );
}
