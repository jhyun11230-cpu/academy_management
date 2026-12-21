"use client";

// 원생별 월 수강료 변경 창 (원생 관리·수납 관리에서 함께 씀)
// - 기본은 수강 반 수강료 합계
// - 프로모션·할인 등으로 다르게 받을 때 "직접 지정" 금액과 사유를 적음
// - 해당 월 미납 청구서가 있으면 그 금액도 함께 바꿀 수 있음

import { useState, type FormEvent } from "react";
import { classFeeOf, useStore } from "@/lib/store";
import type { Student } from "@/lib/types";
import { formatMonthKo, won } from "@/lib/utils";
import { Button, Field, Modal, inputCls } from "./ui";

/** 수강료 입력 칸 + 직접 지정 체크 (원생 등록 창에서도 씀) */
export function FeeFields({
  baseFee, customFee, feeNote, onChange,
}: {
  baseFee: number;
  customFee: number | null;
  feeNote: string;
  onChange: (v: { customFee: number | null; feeNote: string }) => void;
}) {
  const custom = customFee !== null;
  const diff = custom ? customFee - baseFee : 0;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        수강 반 수강료 합계: <b>{won(baseFee)}</b>
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-indigo-600"
          checked={custom}
          onChange={(e) => onChange({ customFee: e.target.checked ? baseFee : null, feeNote: e.target.checked ? feeNote : "" })}
        />
        이 원생은 수강료를 다르게 받음 (프로모션·할인 등)
      </label>
      {custom && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-2">
          <Field label="실제 월 수강료 (원)">
            <input
              type="number"
              min={0}
              step={1000}
              className={inputCls}
              value={customFee}
              onChange={(e) => onChange({ customFee: Math.max(0, Number(e.target.value) || 0), feeNote })}
            />
            <span className={`mt-1 block text-xs ${diff < 0 ? "text-rose-600" : diff > 0 ? "text-emerald-700" : "text-slate-500"}`}>
              {won(customFee)}
              {diff !== 0 && ` (기본보다 ${diff < 0 ? "" : "+"}${diff.toLocaleString("ko-KR")}원${baseFee > 0 && diff < 0 ? `, ${Math.round((-diff / baseFee) * 100)}% 할인` : ""})`}
            </span>
          </Field>
          <Field label="사유">
            <input
              className={inputCls}
              value={feeNote}
              onChange={(e) => onChange({ customFee, feeNote: e.target.value })}
              placeholder="예: 형제 할인 10%, 신규 프로모션 3개월"
            />
          </Field>
        </div>
      )}
    </div>
  );
}

export function FeeModal({ student, billMonth, onClose }: { student: Student; billMonth?: string; onClose: () => void }) {
  const { data, saveStudent, savePayment } = useStore();
  const [v, setV] = useState({ customFee: student.customFee, feeNote: student.feeNote });
  const baseFee = classFeeOf(student, data.classes);
  const newFee = v.customFee ?? baseFee;

  // 해당 월 미납 청구서 (금액이 바뀌면 함께 고칠지 물어봄)
  const bill = billMonth ? data.payments.find((p) => p.studentId === student.id && p.month === billMonth && !p.paid) : undefined;
  const billChanges = !!bill && bill.amount !== newFee;
  const [updateBill, setUpdateBill] = useState(true);

  function submit(e: FormEvent) {
    e.preventDefault();
    saveStudent({ ...student, customFee: v.customFee, feeNote: v.customFee === null ? "" : v.feeNote.trim() });
    if (bill && billChanges && updateBill) savePayment({ ...bill, amount: newFee });
    onClose();
  }

  return (
    <Modal
      title={`${student.name} 월 수강료`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>취소</Button>
          <Button type="submit" form="fee-form">저장</Button>
        </>
      }
    >
      <form id="fee-form" onSubmit={submit} className="space-y-4">
        <FeeFields baseFee={baseFee} customFee={v.customFee} feeNote={v.feeNote} onChange={setV} />
        {billChanges && bill && (
          <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={updateBill} onChange={(e) => setUpdateBill(e.target.checked)} />
            <span>
              {formatMonthKo(bill.month)} 미납 청구서 금액도 {won(bill.amount)} → <b>{won(newFee)}</b>으로 바꾸기
            </span>
          </label>
        )}
        <p className="text-xs text-slate-500">
          바꾼 수강료는 앞으로 만드는 청구서(월별 일괄 생성·학생별 납부 처리)에 적용됩니다. 이미 납부한 청구서는 바뀌지 않습니다.
        </p>
      </form>
    </Modal>
  );
}

/** 표에서 쓰는 수강료 표시: 금액 + 조정 표시 */
export function FeeLabel({ student, fee }: { student: Student; fee: number }) {
  return (
    <span title={student.feeNote || undefined}>
      {won(fee)}
      {student.customFee !== null && (
        <span className="ml-1 rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-medium text-indigo-700">조정</span>
      )}
      {student.customFee !== null && student.feeNote && (
        <span className="block max-w-40 truncate text-xs font-normal text-slate-400">{student.feeNote}</span>
      )}
    </span>
  );
}
