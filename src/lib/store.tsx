"use client";

// 데이터 저장소
// 지금은 브라우저(localStorage)에 저장합니다.
// Supabase 연결 단계에서 이 파일의 내부만 바꾸면 화면 코드는 그대로 쓸 수 있습니다.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  AppData, AttendanceStatus, ClassRoom, Payment, Student, Teacher,
} from "./types";
import { createSampleData } from "./sample-data";
import { newId, today } from "./utils";

const STORAGE_KEY = "academy_management:data:v1";

const emptyData = (): AppData => ({
  teachers: [], classes: [], students: [], attendance: [], payments: [], notices: [],
});

function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...emptyData(), ...(JSON.parse(raw) as Partial<AppData>) };
  } catch {
    // 저장된 데이터가 깨졌으면 샘플로 시작
  }
  return createSampleData();
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];
}

export interface StoreValue {
  data: AppData;
  saveTeacher(t: Teacher): void;
  removeTeacher(id: string): void;
  saveClass(c: ClassRoom): void;
  removeClass(id: string): void;
  setClassStudents(classId: string, studentIds: string[]): void;
  saveStudent(s: Student): void;
  removeStudent(id: string): void;
  setAttendance(date: string, classId: string, studentId: string, status: AttendanceStatus | null): void;
  setAttendanceAll(date: string, classId: string, studentIds: string[], status: AttendanceStatus | null): void;
  savePayment(p: Payment): void;
  removePayment(id: string): void;
  /** 해당 월 청구서를 재원생 전체에 대해 만들고, 새로 만든 건수를 돌려줌 */
  createMonthlyBills(month: string): number;
  addNotice(content: string): void;
  removeNotice(id: string): void;
  resetToSample(): void;
  clearAll(): void;
}

const StoreContext = createContext<StoreValue | null>(null);
const ResetContext = createContext<(() => void) | null>(null);

/** 화면에서 데이터와 저장 기능을 꺼내 쓰는 함수 (BrowserPage 안의 화면에서만 사용) */
export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore는 브라우저에서 StoreProvider 안에서만 사용할 수 있습니다.");
  return v;
}

/** 샘플 데이터 초기화 (공통 메뉴 틀에서 사용) */
export function useResetToSample(): () => void {
  const v = useContext(ResetContext);
  if (!v) throw new Error("useResetToSample은 StoreProvider 안에서만 사용할 수 있습니다.");
  return v;
}

/** 원생의 월 수강료 합계 (수강 중인 반 수강료 합) */
export function monthlyFeeOf(student: Student, classes: ClassRoom[]): number {
  return student.classIds.reduce((sum, id) => sum + (classes.find((c) => c.id === id)?.fee ?? 0), 0);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // 서버에서는 데이터가 없고(null), 브라우저에서 처음 그릴 때 localStorage에서 읽어 옵니다.
  // 데이터를 쓰는 화면은 모두 BrowserPage(브라우저 전용) 안에 있으므로 서버 화면과 어긋나지 않습니다.
  const [data, setData] = useState<AppData | null>(() => (typeof window === "undefined" ? null : loadData()));

  useEffect(() => {
    if (data) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const reset = useMemo(() => () => setData(createSampleData()), []);

  const value = useMemo<StoreValue | null>(() => {
    if (!data) return null;
    // 아래 함수들은 data가 있을 때만 호출되므로 d!는 항상 값이 있습니다.
    const update = (fn: (d: AppData) => AppData) => setData((d) => fn(d!));

    const removeAttendanceKey = (list: AppData["attendance"], date: string, classId: string, studentId: string) =>
      list.filter((a) => !(a.date === date && a.classId === classId && a.studentId === studentId));

    return {
      data,

      saveTeacher: (t) => update((d) => ({ ...d, teachers: upsert(d.teachers, t) })),
      removeTeacher: (id) =>
        update((d) => ({
          ...d,
          teachers: d.teachers.filter((t) => t.id !== id),
          classes: d.classes.map((c) => (c.teacherId === id ? { ...c, teacherId: "" } : c)),
        })),

      saveClass: (c) => update((d) => ({ ...d, classes: upsert(d.classes, c) })),
      removeClass: (id) =>
        update((d) => ({
          ...d,
          classes: d.classes.filter((c) => c.id !== id),
          students: d.students.map((s) =>
            s.classIds.includes(id) ? { ...s, classIds: s.classIds.filter((x) => x !== id) } : s,
          ),
          attendance: d.attendance.filter((a) => a.classId !== id),
        })),
      setClassStudents: (classId, studentIds) =>
        update((d) => ({
          ...d,
          students: d.students.map((s) => {
            const has = s.classIds.includes(classId);
            const want = studentIds.includes(s.id);
            if (has === want) return s;
            return { ...s, classIds: want ? [...s.classIds, classId] : s.classIds.filter((x) => x !== classId) };
          }),
        })),

      saveStudent: (s) => update((d) => ({ ...d, students: upsert(d.students, s) })),
      removeStudent: (id) =>
        update((d) => ({
          ...d,
          students: d.students.filter((s) => s.id !== id),
          attendance: d.attendance.filter((a) => a.studentId !== id),
          payments: d.payments.filter((p) => p.studentId !== id),
        })),

      setAttendance: (date, classId, studentId, status) =>
        update((d) => {
          const rest = removeAttendanceKey(d.attendance, date, classId, studentId);
          return {
            ...d,
            attendance: status ? [...rest, { id: newId(), date, classId, studentId, status }] : rest,
          };
        }),
      setAttendanceAll: (date, classId, studentIds, status) =>
        update((d) => {
          const rest = d.attendance.filter(
            (a) => !(a.date === date && a.classId === classId && studentIds.includes(a.studentId)),
          );
          const added = status
            ? studentIds.map((studentId) => ({ id: newId(), date, classId, studentId, status }))
            : [];
          return { ...d, attendance: [...rest, ...added] };
        }),

      savePayment: (p) => update((d) => ({ ...d, payments: upsert(d.payments, p) })),
      removePayment: (id) => update((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) })),
      createMonthlyBills: (month) => {
        const billed = new Set(data.payments.filter((p) => p.month === month).map((p) => p.studentId));
        const created: Payment[] = data.students
          .filter((s) => s.status === "재원" && !billed.has(s.id))
          .map((s) => ({ s, amount: monthlyFeeOf(s, data.classes) }))
          .filter(({ amount }) => amount > 0)
          .map(({ s, amount }) => ({
            id: newId(), studentId: s.id, month, amount, paid: false, paidAt: "", method: "", memo: "",
          }));
        if (created.length) update((d) => ({ ...d, payments: [...d.payments, ...created] }));
        return created.length;
      },

      addNotice: (content) =>
        update((d) => ({ ...d, notices: [{ id: newId(), date: today(), content }, ...d.notices] })),
      removeNotice: (id) => update((d) => ({ ...d, notices: d.notices.filter((n) => n.id !== id) })),

      resetToSample: () => setData(createSampleData()),
      clearAll: () => setData(emptyData()),
    };
  }, [data]);

  return (
    <ResetContext value={reset}>
      <StoreContext value={value}>{children}</StoreContext>
    </ResetContext>
  );
}
