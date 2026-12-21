"use client";

// 데이터 저장소
// - Supabase 연결 정보(.env.local 또는 Vercel 환경변수)가 있으면 → Supabase DB에 저장
// - 없으면 → 예전처럼 이 브라우저(localStorage)에 저장
// 화면 코드는 useStore()만 쓰므로, 저장 방식이 바뀌어도 화면은 그대로입니다.
//
// 동작 방식: 화면에는 바뀐 내용을 먼저 바로 보여 주고(빠름), 뒤에서 DB에 차례대로 저장합니다.
// 저장에 실패하면 화면 위에 오류를 띄우고, DB의 실제 내용으로 다시 불러옵니다.

import { createContext, use, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_SETTINGS,
  type AppData, type AttendanceRecord, type AttendanceStatus, type ClassRoom, type Consultation, type LessonLog,
  type Payment, type Settings, type Student, type Teacher,
} from "./types";
import { createSampleData } from "./sample-data";
import { newId, today } from "./utils";
import { supabase } from "./supabase";
import * as db from "./db";

const STORAGE_KEY = "academy_management:data:v1";

/** 지금 저장 방식: "supabase" = DB, "local" = 이 브라우저 */
export const STORAGE_MODE: "supabase" | "local" = supabase ? "supabase" : "local";

const emptyData = (settings: Settings = DEFAULT_SETTINGS): AppData => ({
  teachers: [], classes: [], students: [], attendance: [], payments: [], notices: [],
  consultations: [], lessonLogs: [], settings,
});

function loadLocal(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppData>;
      const d = { ...emptyData(), ...saved, settings: { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) } };
      // 예전에 저장된 원생에는 수납일 칸이 없으므로 채워 줌
      d.lessonLogs = d.lessonLogs.map((l) => ({ ...l, parentNotice: l.parentNotice ?? "" }));
      d.students = d.students.map((st) => ({
        ...st, payDay: st.payDay ?? null, customFee: st.customFee ?? null, feeNote: st.feeNote ?? "",
      }));
      return d;
    }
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
  saveConsultation(c: Consultation): void;
  removeConsultation(id: string): void;
  saveLessonLog(l: LessonLog): void;
  removeLessonLog(id: string): void;
  saveSettings(s: Settings): void;
  resetToSample(): void;
  clearAll(): void;
}

/** 저장 상태 (공통 메뉴 틀에서 표시용) */
export interface StoreStatus {
  mode: "supabase" | "local";
  loading: boolean;
  saving: boolean;
  error: string;
  dismissError(): void;
  reload(): void;
}

interface StoreContextValue {
  value: StoreValue | null;
  /** 처음 불러오기가 끝나면 풀리는 약속 (그 전에는 화면이 '불러오는 중'으로 기다림) */
  ready: Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const ResetContext = createContext<(() => void) | null>(null);
const StatusContext = createContext<StoreStatus | null>(null);

/** 화면에서 데이터와 저장 기능을 꺼내 쓰는 함수 (BrowserPage 안의 화면에서만 사용) */
export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore는 StoreProvider 안에서만 사용할 수 있습니다.");
  if (!v.value) use(v.ready); // DB에서 불러오는 동안 '불러오는 중' 화면을 보여 줌
  return v.value!;
}

/** 샘플 데이터 초기화 (공통 메뉴 틀에서 사용) */
export function useResetToSample(): () => void {
  const v = useContext(ResetContext);
  if (!v) throw new Error("useResetToSample은 StoreProvider 안에서만 사용할 수 있습니다.");
  return v;
}

/** 저장 방식·저장 중·오류 상태 */
export function useStoreStatus(): StoreStatus {
  const v = useContext(StatusContext);
  if (!v) throw new Error("useStoreStatus는 StoreProvider 안에서만 사용할 수 있습니다.");
  return v;
}

/** 수강 중인 반 수강료 합계 (기본 수강료) */
export function classFeeOf(student: Pick<Student, "classIds">, classes: ClassRoom[]): number {
  return student.classIds.reduce((sum, id) => sum + (classes.find((c) => c.id === id)?.fee ?? 0), 0);
}

/** 원생의 실제 월 수강료: 직접 지정한 금액이 있으면 그 금액, 없으면 반 수강료 합계 */
export function monthlyFeeOf(student: Pick<Student, "classIds" | "customFee">, classes: ClassRoom[]): number {
  return student.customFee ?? classFeeOf(student, classes);
}

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // 브라우저 저장 방식은 처음 그릴 때 바로 읽고, DB 방식은 아래 useEffect에서 불러옵니다.
  const [data, setData] = useState<AppData | null>(() =>
    STORAGE_MODE === "local" && typeof window !== "undefined" ? loadLocal() : null,
  );
  const [ready] = useState(createDeferred);
  const [loading, setLoading] = useState(STORAGE_MODE === "supabase");
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");

  // DB 저장 작업을 한 줄로 세워 순서대로 처리 (원생 저장 → 그 원생 출결 저장 순서가 꼬이지 않도록)
  const queue = useRef<Promise<void>>(Promise.resolve());

  // 최신 데이터를 함수 안에서 읽기 위한 보관함
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // 데이터가 처음 준비되면 기다리던 화면들을 깨움
  useEffect(() => {
    if (data) ready.resolve();
  }, [data, ready]);

  // 브라우저 저장 방식: 바뀔 때마다 localStorage에 저장
  useEffect(() => {
    if (STORAGE_MODE === "local" && data) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  // DB 방식: 전체 불러오기 (처음 한 번 + 저장 실패 시 다시)
  const fetchAll = useMemo(
    () => () => {
      if (!supabase) return;
      db.loadAll(supabase)
        .then((d) => setData(d))
        .catch((e: unknown) => {
          setError(`DB에서 데이터를 불러오지 못했습니다. ${e instanceof Error ? e.message : String(e)}`);
          setData((d) => d ?? emptyData()); // 화면은 빈 상태로라도 열리게
        })
        .finally(() => setLoading(false));
    },
    [],
  );
  useEffect(() => fetchAll(), [fetchAll]); // 처음 로딩 상태(loading=true)는 useState에서 이미 켜 둠
  const reload = useMemo(
    () => () => {
      setLoading(true);
      fetchAll();
    },
    [fetchAll],
  );

  /** DB에 저장할 일을 줄 세우기 (브라우저 저장 방식이면 아무것도 안 함) */
  const persist = useMemo(
    () => (job: (client: NonNullable<typeof supabase>) => Promise<void>) => {
      if (!supabase) return;
      const client = supabase;
      setPending((n) => n + 1);
      queue.current = queue.current
        .then(() => job(client))
        .catch((e: unknown) => {
          setError(`저장하지 못했습니다. ${e instanceof Error ? e.message : String(e)} — DB 내용으로 다시 불러옵니다.`);
          reload();
        })
        .finally(() => setPending((n) => n - 1));
    },
    [reload],
  );

  const reset = useMemo(
    () => () => {
      // 관리자 설정은 그대로 두고 나머지만 샘플로
      const sample = { ...createSampleData(), settings: dataRef.current?.settings ?? DEFAULT_SETTINGS };
      setData(sample);
      persist(async (c) => {
        await db.deleteEverything(c);
        await db.insertEverything(c, sample);
      });
    },
    [persist],
  );

  const value = useMemo<StoreValue | null>(() => {
    if (!data) return null;
    // 아래 함수들은 data가 있을 때만 호출되므로 d!는 항상 값이 있습니다.
    const update = (fn: (d: AppData) => AppData) => setData((d) => fn(d!));

    const removeAttendanceKey = (list: AppData["attendance"], date: string, classId: string, studentId: string) =>
      list.filter((a) => !(a.date === date && a.classId === classId && a.studentId === studentId));

    return {
      data,

      saveTeacher: (t) => {
        update((d) => ({ ...d, teachers: upsert(d.teachers, t) }));
        persist((c) => db.upsertTeacher(c, t));
      },
      removeTeacher: (id) => {
        update((d) => ({
          ...d,
          teachers: d.teachers.filter((t) => t.id !== id),
          classes: d.classes.map((c) => (c.teacherId === id ? { ...c, teacherId: "" } : c)),
        }));
        persist((c) => db.removeRow(c, "teachers", id)); // 담당 반의 강사 칸은 DB가 자동으로 비움
      },

      saveClass: (cl) => {
        update((d) => ({ ...d, classes: upsert(d.classes, cl) }));
        persist((c) => db.upsertClass(c, cl));
      },
      removeClass: (id) => {
        update((d) => ({
          ...d,
          classes: d.classes.filter((c) => c.id !== id),
          students: d.students.map((s) =>
            s.classIds.includes(id) ? { ...s, classIds: s.classIds.filter((x) => x !== id) } : s,
          ),
          attendance: d.attendance.filter((a) => a.classId !== id),
          lessonLogs: d.lessonLogs.filter((l) => l.classId !== id),
        }));
        persist((c) => db.removeRow(c, "classes", id)); // 수강 등록·출결은 DB가 함께 지움
      },
      setClassStudents: (classId, studentIds) => {
        const added = studentIds.filter((sid) => !data.students.find((s) => s.id === sid)?.classIds.includes(classId));
        const removed = data.students
          .filter((s) => s.classIds.includes(classId) && !studentIds.includes(s.id))
          .map((s) => s.id);
        update((d) => ({
          ...d,
          students: d.students.map((s) => {
            const has = s.classIds.includes(classId);
            const want = studentIds.includes(s.id);
            if (has === want) return s;
            return { ...s, classIds: want ? [...s.classIds, classId] : s.classIds.filter((x) => x !== classId) };
          }),
        }));
        persist(async (c) => {
          await db.addEnrollments(c, added.map((studentId) => ({ classId, studentId })));
          await db.removeEnrollments(c, removed.map((studentId) => ({ classId, studentId })));
        });
      },

      saveStudent: (s) => {
        const before = data.students.find((x) => x.id === s.id)?.classIds ?? [];
        const added = s.classIds.filter((id) => !before.includes(id));
        const removed = before.filter((id) => !s.classIds.includes(id));
        update((d) => ({ ...d, students: upsert(d.students, s) }));
        persist(async (c) => {
          await db.upsertStudent(c, s);
          await db.addEnrollments(c, added.map((classId) => ({ classId, studentId: s.id })));
          await db.removeEnrollments(c, removed.map((classId) => ({ classId, studentId: s.id })));
        });
      },
      removeStudent: (id) => {
        update((d) => ({
          ...d,
          students: d.students.filter((s) => s.id !== id),
          attendance: d.attendance.filter((a) => a.studentId !== id),
          payments: d.payments.filter((p) => p.studentId !== id),
          lessonLogs: d.lessonLogs.filter((l) => l.studentId !== id),
          consultations: d.consultations.map((c) => (c.studentId === id ? { ...c, studentId: "" } : c)),
        }));
        persist((c) => db.removeRow(c, "students", id)); // 출결·수납·수강 등록·수업일지는 DB가 함께 지움
      },

      setAttendance: (date, classId, studentId, status) => {
        const rec: AttendanceRecord | null = status ? { id: newId(), date, classId, studentId, status } : null;
        update((d) => {
          const rest = removeAttendanceKey(d.attendance, date, classId, studentId);
          return { ...d, attendance: rec ? [...rest, rec] : rest };
        });
        persist((c) => (rec ? db.upsertAttendance(c, [rec]) : db.removeAttendance(c, date, classId, [studentId])));
      },
      setAttendanceAll: (date, classId, studentIds, status) => {
        const added: AttendanceRecord[] = status
          ? studentIds.map((studentId) => ({ id: newId(), date, classId, studentId, status }))
          : [];
        update((d) => {
          const rest = d.attendance.filter(
            (a) => !(a.date === date && a.classId === classId && studentIds.includes(a.studentId)),
          );
          return { ...d, attendance: [...rest, ...added] };
        });
        persist((c) => (status ? db.upsertAttendance(c, added) : db.removeAttendance(c, date, classId, studentIds)));
      },

      savePayment: (p) => {
        update((d) => ({ ...d, payments: upsert(d.payments, p) }));
        persist((c) => db.upsertPayments(c, [p]));
      },
      removePayment: (id) => {
        update((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) }));
        persist((c) => db.removeRow(c, "payments", id));
      },
      createMonthlyBills: (month) => {
        const billed = new Set(data.payments.filter((p) => p.month === month).map((p) => p.studentId));
        const created: Payment[] = data.students
          .filter((s) => s.status === "재원" && !billed.has(s.id))
          .map((s) => ({ s, amount: monthlyFeeOf(s, data.classes) }))
          .filter(({ amount }) => amount > 0)
          .map(({ s, amount }) => ({
            id: newId(), studentId: s.id, month, amount, paid: false, paidAt: "", method: "", memo: "",
          }));
        if (created.length) {
          update((d) => ({ ...d, payments: [...d.payments, ...created] }));
          persist((c) => db.upsertPayments(c, created));
        }
        return created.length;
      },

      addNotice: (content) => {
        const n = { id: newId(), date: today(), content };
        update((d) => ({ ...d, notices: [n, ...d.notices] }));
        persist((c) => db.insertNotice(c, n));
      },
      removeNotice: (id) => {
        update((d) => ({ ...d, notices: d.notices.filter((n) => n.id !== id) }));
        persist((c) => db.removeRow(c, "notices", id));
      },

      saveConsultation: (cs) => {
        update((d) => ({ ...d, consultations: upsert(d.consultations, cs) }));
        persist((c) => db.upsertConsultation(c, cs));
      },
      removeConsultation: (id) => {
        update((d) => ({ ...d, consultations: d.consultations.filter((x) => x.id !== id) }));
        persist((c) => db.removeRow(c, "consultations", id));
      },
      saveLessonLog: (l) => {
        update((d) => ({ ...d, lessonLogs: upsert(d.lessonLogs, l) }));
        persist((c) => db.upsertLessonLog(c, l));
      },
      removeLessonLog: (id) => {
        update((d) => ({ ...d, lessonLogs: d.lessonLogs.filter((x) => x.id !== id) }));
        persist((c) => db.removeRow(c, "lesson_logs", id));
      },
      saveSettings: (st) => {
        update((d) => ({ ...d, settings: st }));
        persist((c) => db.saveSettings(c, st));
      },

      resetToSample: reset,
      clearAll: () => {
        setData((d) => emptyData(d?.settings));
        persist((c) => db.deleteEverything(c));
      },
    };
  }, [data, persist, reset]);

  const status = useMemo<StoreStatus>(
    () => ({ mode: STORAGE_MODE, loading, saving: pending > 0, error, dismissError: () => setError(""), reload }),
    [loading, pending, error, reload],
  );

  const ctx = useMemo<StoreContextValue>(() => ({ value, ready: ready.promise }), [value, ready]);

  return (
    <StatusContext value={status}>
      <ResetContext value={reset}>
        <StoreContext value={ctx}>{children}</StoreContext>
      </ResetContext>
    </StatusContext>
  );
}
