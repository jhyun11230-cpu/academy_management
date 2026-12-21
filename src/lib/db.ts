// Supabase DB 읽기/쓰기
// 화면에서 쓰는 모양(types.ts)과 DB 표의 모양(docs/supabase_schema.sql)을 서로 바꿔 줍니다.
//   화면: teacherId, hiredAt ...   ↔   DB: teacher_id, hired_at ...
//   화면의 빈 날짜 ""             ↔   DB의 빈 칸 null

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_SETTINGS,
  type AppData, type AttendanceRecord, type AttendanceStatus, type ClassRoom, type Consultation, type ConsultResult,
  type LessonLog, type Notice, type Payment, type PayMethod, type Settings, type Student, type StudentStatus, type Teacher,
} from "./types";

type Row = Record<string, unknown>;

const str = (v: unknown) => (v == null ? "" : String(v));
const orNull = (v: string) => (v ? v : null);

// ---------- DB 행 → 화면 데이터 ----------
const toTeacher = (r: Row): Teacher => ({
  id: str(r.id), name: str(r.name), subject: str(r.subject), phone: str(r.phone),
  hiredAt: str(r.hired_at), memo: str(r.memo),
});
const toClass = (r: Row): ClassRoom => ({
  id: str(r.id), name: str(r.name), subject: str(r.subject), teacherId: str(r.teacher_id),
  days: Array.isArray(r.days) ? (r.days as string[]) : [],
  startTime: str(r.start_time), endTime: str(r.end_time), fee: Number(r.fee ?? 0), memo: str(r.memo),
});
const toStudent = (r: Row, classIds: string[]): Student => ({
  id: str(r.id), name: str(r.name), grade: str(r.grade), school: str(r.school), phone: str(r.phone),
  parentName: str(r.parent_name), parentPhone: str(r.parent_phone), classIds,
  status: str(r.status) as StudentStatus, enrolledAt: str(r.enrolled_at),
  payDay: r.pay_day == null ? null : Number(r.pay_day),
  customFee: r.custom_fee == null ? null : Number(r.custom_fee), feeNote: str(r.fee_note), memo: str(r.memo),
});
const toAttendance = (r: Row): AttendanceRecord => ({
  id: str(r.id), date: str(r.date), classId: str(r.class_id), studentId: str(r.student_id),
  status: str(r.status) as AttendanceStatus,
});
const toPayment = (r: Row): Payment => ({
  id: str(r.id), studentId: str(r.student_id), month: str(r.month), amount: Number(r.amount ?? 0),
  paid: Boolean(r.paid), paidAt: str(r.paid_at), method: str(r.method) as PayMethod | "", memo: str(r.memo),
});
const toNotice = (r: Row): Notice => ({ id: str(r.id), date: str(r.date), content: str(r.content) });
const toConsultation = (r: Row): Consultation => ({
  id: str(r.id), date: str(r.date), name: str(r.name), grade: str(r.grade), school: str(r.school),
  parentName: str(r.parent_name), phone: str(r.phone), channel: str(r.channel), subject: str(r.subject),
  content: str(r.content), result: str(r.result) as ConsultResult, resultMemo: str(r.result_memo),
  followUpDate: str(r.follow_up_date), studentId: str(r.student_id),
});
const toLessonLog = (r: Row): LessonLog => ({
  id: str(r.id), classId: str(r.class_id), studentId: str(r.student_id), date: str(r.date),
  content: str(r.content), homework: str(r.homework), memo: str(r.memo), parentNotice: str(r.parent_notice),
});

// ---------- 화면 데이터 → DB 행 ----------
const fromTeacher = (t: Teacher) => ({
  id: t.id, name: t.name, subject: t.subject, phone: t.phone, hired_at: orNull(t.hiredAt), memo: t.memo,
});
const fromClass = (c: ClassRoom) => ({
  id: c.id, name: c.name, subject: c.subject, teacher_id: orNull(c.teacherId), days: c.days,
  start_time: c.startTime, end_time: c.endTime, fee: c.fee, memo: c.memo,
});
const fromStudent = (s: Student) => ({
  id: s.id, name: s.name, grade: s.grade, school: s.school, phone: s.phone, parent_name: s.parentName,
  parent_phone: s.parentPhone, status: s.status, enrolled_at: orNull(s.enrolledAt), pay_day: s.payDay,
  custom_fee: s.customFee, fee_note: s.feeNote, memo: s.memo,
});
const fromAttendance = (a: AttendanceRecord) => ({
  id: a.id, date: a.date, class_id: a.classId, student_id: a.studentId, status: a.status,
});
const fromPayment = (p: Payment) => ({
  id: p.id, student_id: p.studentId, month: p.month, amount: p.amount, paid: p.paid,
  paid_at: orNull(p.paidAt), method: p.method, memo: p.memo,
});
const fromNotice = (n: Notice) => ({ id: n.id, date: n.date, content: n.content });
const fromConsultation = (c: Consultation) => ({
  id: c.id, date: c.date, name: c.name, grade: c.grade, school: c.school, parent_name: c.parentName,
  phone: c.phone, channel: c.channel, subject: c.subject, content: c.content, result: c.result,
  result_memo: c.resultMemo, follow_up_date: orNull(c.followUpDate), student_id: orNull(c.studentId),
});
const fromLessonLog = (l: LessonLog) => ({
  id: l.id, class_id: l.classId, student_id: l.studentId, date: l.date,
  content: l.content, homework: l.homework, memo: l.memo, parent_notice: l.parentNotice,
});

const SETTINGS_KEY = "main";

/** 오류가 있으면 사람이 읽을 수 있는 메시지로 던짐 */
function check(error: { message: string } | null, what: string) {
  if (!error) return;
  const missing = /does not exist|Could not find/i.test(error.message);
  throw new Error(
    `${what} 실패: ${error.message}` +
      (missing ? " → 새로 추가된 표가 아직 없습니다. Supabase SQL Editor에서 docs/supabase_schema.sql을 다시 실행해 주세요." : ""),
  );
}

/** 한 번에 최대 1000줄까지만 오므로, 끝까지 나눠서 읽어 옴 */
async function selectAll(
  db: SupabaseClient, table: string, orderBy: [string, string], ascending = true,
): Promise<Row[]> {
  const PAGE = 1000;
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select("*")
      .order(orderBy[0], { ascending }).order(orderBy[1], { ascending })
      .range(from, from + PAGE - 1);
    check(error, `${table} 불러오기`);
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) return rows;
  }
}

/** 전체 데이터 불러오기 */
export async function loadAll(db: SupabaseClient): Promise<AppData> {
  const [teachers, classes, students, links, attendance, payments, notices, consultations, lessonLogs, settingsRows] = await Promise.all([
    selectAll(db, "teachers", ["created_at", "id"]),
    selectAll(db, "classes", ["created_at", "id"]),
    selectAll(db, "students", ["created_at", "id"]),
    selectAll(db, "class_students", ["created_at", "class_id"]),
    selectAll(db, "attendance", ["date", "id"]),
    selectAll(db, "payments", ["created_at", "id"]),
    // 공지는 최신이 위로
    selectAll(db, "notices", ["date", "created_at"], false),
    selectAll(db, "consultations", ["date", "created_at"], false),
    selectAll(db, "lesson_logs", ["date", "created_at"], false),
    selectAll(db, "app_settings", ["key", "updated_at"]),
  ]);
  const savedSettings = settingsRows.find((r) => r.key === SETTINGS_KEY)?.value as Partial<Settings> | undefined;

  const classIdsOf = new Map<string, string[]>();
  for (const l of links) {
    const sid = str(l.student_id);
    classIdsOf.set(sid, [...(classIdsOf.get(sid) ?? []), str(l.class_id)]);
  }

  return {
    teachers: teachers.map(toTeacher),
    classes: classes.map(toClass),
    students: students.map((r) => toStudent(r, classIdsOf.get(str(r.id)) ?? [])),
    attendance: attendance.map(toAttendance),
    payments: payments.map(toPayment),
    notices: notices.map(toNotice),
    consultations: consultations.map(toConsultation),
    lessonLogs: lessonLogs.map(toLessonLog),
    settings: { ...DEFAULT_SETTINGS, ...(savedSettings ?? {}) },
  };
}

// ---------- 저장 / 삭제 ----------
export async function upsertTeacher(db: SupabaseClient, t: Teacher) {
  check((await db.from("teachers").upsert(fromTeacher(t))).error, "강사 저장");
}
export async function upsertClass(db: SupabaseClient, c: ClassRoom) {
  check((await db.from("classes").upsert(fromClass(c))).error, "반 저장");
}
export async function upsertStudent(db: SupabaseClient, s: Student) {
  check((await db.from("students").upsert(fromStudent(s))).error, "원생 저장");
}
export async function upsertPayments(db: SupabaseClient, list: Payment[]) {
  if (list.length) check((await db.from("payments").upsert(list.map(fromPayment))).error, "수납 저장");
}
export async function insertNotice(db: SupabaseClient, n: Notice) {
  check((await db.from("notices").insert(fromNotice(n))).error, "공지 저장");
}

export async function upsertConsultation(db: SupabaseClient, c: Consultation) {
  check((await db.from("consultations").upsert(fromConsultation(c))).error, "상담 저장");
}
export async function upsertLessonLog(db: SupabaseClient, l: LessonLog) {
  check((await db.from("lesson_logs").upsert(fromLessonLog(l))).error, "수업일지 저장");
}
export async function saveSettings(db: SupabaseClient, s: Settings) {
  const { error } = await db.from("app_settings").upsert({ key: SETTINGS_KEY, value: s, updated_at: new Date().toISOString() });
  check(error, "설정 저장");
}

export async function removeRow(
  db: SupabaseClient,
  table: "teachers" | "classes" | "students" | "payments" | "notices" | "consultations" | "lesson_logs",
  id: string,
) {
  check((await db.from(table).delete().eq("id", id)).error, "삭제");
}

/** 수강 등록 추가/해제 */
export async function addEnrollments(db: SupabaseClient, pairs: { classId: string; studentId: string }[]) {
  if (!pairs.length) return;
  const rows = pairs.map((p) => ({ class_id: p.classId, student_id: p.studentId }));
  check((await db.from("class_students").upsert(rows, { ignoreDuplicates: true })).error, "수강 등록");
}
export async function removeEnrollments(db: SupabaseClient, pairs: { classId: string; studentId: string }[]) {
  for (const p of pairs) {
    const { error } = await db.from("class_students").delete().eq("class_id", p.classId).eq("student_id", p.studentId);
    check(error, "수강 해제");
  }
}

/** 출결 기록: 같은 날짜·반·원생이면 덮어씀 */
export async function upsertAttendance(db: SupabaseClient, list: AttendanceRecord[]) {
  if (!list.length) return;
  const { error } = await db.from("attendance").upsert(list.map(fromAttendance), { onConflict: "date,class_id,student_id" });
  check(error, "출결 저장");
}
export async function removeAttendance(db: SupabaseClient, date: string, classId: string, studentIds: string[]) {
  if (!studentIds.length) return;
  const { error } = await db.from("attendance").delete().eq("date", date).eq("class_id", classId).in("student_id", studentIds);
  check(error, "출결 삭제");
}

/** 모든 데이터 지우기 (자식 표부터). 관리자 설정은 지우지 않음 */
export async function deleteEverything(db: SupabaseClient) {
  for (const table of [
    "lesson_logs", "consultations", "attendance", "payments", "class_students", "notices", "classes", "students", "teachers",
  ]) {
    const keyCol = table === "class_students" ? "class_id" : "id";
    check((await db.from(table).delete().not(keyCol, "is", null)).error, `${table} 비우기`);
  }
}

/** 전체 데이터 한꺼번에 넣기 (샘플 데이터 초기화용, 부모 표부터) */
export async function insertEverything(db: SupabaseClient, d: AppData) {
  const steps: [string, Row[]][] = [
    ["teachers", d.teachers.map(fromTeacher)],
    ["classes", d.classes.map(fromClass)],
    ["students", d.students.map(fromStudent)],
    ["class_students", d.students.flatMap((s) => s.classIds.map((classId) => ({ class_id: classId, student_id: s.id })))],
    ["attendance", d.attendance.map(fromAttendance)],
    ["payments", d.payments.map(fromPayment)],
    ["notices", d.notices.map(fromNotice)],
    ["consultations", d.consultations.map(fromConsultation)],
    ["lesson_logs", d.lessonLogs.map(fromLessonLog)],
  ];
  for (const [table, rows] of steps) {
    if (rows.length) check((await db.from(table).insert(rows)).error, `${table} 넣기`);
  }
}
