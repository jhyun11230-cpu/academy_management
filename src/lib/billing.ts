// 학생별 수납일 계산
// 원생마다 "매월 N일"이 수납일입니다. 오늘 기준으로 이번 회차 수납일과 D-day를 구합니다.
//  - 이번 달 수납일이 아직 안 지났으면 → 이번 달이 이번 회차
//  - 지났는데 이번 달 수강료를 냈으면 → 다음 달이 이번 회차
//  - 지났는데 안 냈으면 → 이번 달 그대로 (연체)

import type { Payment, Student } from "./types";
import { addMonths, daysBetween, dueDateOf } from "./utils";

export type CycleStatus = "완납" | "미납" | "청구 전";

export interface BillingCycle {
  month: string; // 회차 (YYYY-MM)
  due: string; // 수납일 (YYYY-MM-DD)
  dday: number; // 남은 날 (음수 = 지남)
  payment?: Payment; // 이 회차 청구서 (없으면 undefined)
  status: CycleStatus;
  /** 알림 대상: 아직 안 냈고, 수납일까지 0~notifyDays일 남음 */
  isNotifyTarget: boolean;
  /** 연체: 수납일이 지났는데 안 냄 */
  isOverdue: boolean;
}

export function billingCycleOf(
  student: Student,
  payments: Payment[],
  today: string,
  notifyDays: number,
): BillingCycle | null {
  if (!student.payDay) return null;
  const find = (month: string) => payments.find((p) => p.studentId === student.id && p.month === month);

  let month = today.slice(0, 7);
  let due = dueDateOf(student.payDay, month);
  let payment = find(month);
  if (today > due && payment?.paid) {
    month = addMonths(month, 1);
    due = dueDateOf(student.payDay, month);
    payment = find(month);
  }

  const dday = daysBetween(today, due);
  const status: CycleStatus = payment ? (payment.paid ? "완납" : "미납") : "청구 전";
  const unpaid = status !== "완납";
  return {
    month, due, dday, payment, status,
    isNotifyTarget: unpaid && dday >= 0 && dday <= notifyDays,
    isOverdue: unpaid && dday < 0,
  };
}
