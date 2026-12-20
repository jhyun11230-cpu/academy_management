// 학원 운영 프로그램에서 다루는 데이터의 모양(설계도)
// 나중에 Supabase DB 테이블도 이 구조를 기준으로 만듭니다.

export const STUDENT_STATUSES = ["재원", "휴원", "퇴원"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const ATTENDANCE_STATUSES = ["출석", "지각", "조퇴", "결석"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const PAY_METHODS = ["카드", "계좌이체", "현금"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

export const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;

export const GRADES = [
  "초1", "초2", "초3", "초4", "초5", "초6",
  "중1", "중2", "중3",
  "고1", "고2", "고3",
  "기타",
] as const;

/** 강사 */
export interface Teacher {
  id: string;
  name: string;
  subject: string;
  phone: string;
  hiredAt: string; // YYYY-MM-DD
  memo: string;
}

/** 반(수업) */
export interface ClassRoom {
  id: string;
  name: string;
  subject: string;
  teacherId: string;
  days: string[]; // 수업 요일: ["월", "수", "금"]
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  fee: number; // 월 수강료(원)
  memo: string;
}

/** 원생 */
export interface Student {
  id: string;
  name: string;
  grade: string;
  school: string;
  phone: string;
  parentName: string;
  parentPhone: string;
  classIds: string[]; // 수강 중인 반
  status: StudentStatus;
  enrolledAt: string; // 등록일 YYYY-MM-DD
  memo: string;
}

/** 출결 기록 (날짜 + 반 + 원생 하나당 1건) */
export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string;
  studentId: string;
  status: AttendanceStatus;
}

/** 수납(월 수강료 청구서) */
export interface Payment {
  id: string;
  studentId: string;
  month: string; // YYYY-MM
  amount: number;
  paid: boolean;
  paidAt: string; // 납부일 YYYY-MM-DD (미납이면 "")
  method: PayMethod | "";
  memo: string;
}

/** 공지사항 */
export interface Notice {
  id: string;
  date: string;
  content: string;
}

export interface AppData {
  teachers: Teacher[];
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  payments: Payment[];
  notices: Notice[];
}
