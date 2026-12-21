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
  /** 매월 수강료 납부일 (1~31). null = 미지정 */
  payDay: number | null;
  /** 월 수강료 직접 지정 (프로모션·할인 등). null = 수강 반 수강료 합계 그대로 */
  customFee: number | null;
  /** 수강료 조정 사유 (예: 형제 할인 10%) */
  feeNote: string;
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

export const CONSULT_RESULTS = ["상담중", "입회", "미입회"] as const;
export type ConsultResult = (typeof CONSULT_RESULTS)[number];

/** 상담 기록 (입회 전 예비 원생) */
export interface Consultation {
  id: string;
  date: string; // 상담일 YYYY-MM-DD
  name: string; // 학생 이름
  grade: string;
  school: string;
  parentName: string;
  phone: string; // 연락처(보호자)
  channel: string; // 상담 경로: 전화·방문·소개 등
  subject: string; // 관심 과목
  content: string; // 상담 내용
  result: ConsultResult;
  resultMemo: string; // 결과 메모 (미입회 사유 등)
  followUpDate: string; // 다음 연락 예정일 (없으면 "")
  studentId: string; // 입회 후 등록된 원생 (없으면 "")
}

/** 수업일지 (반 + 원생 + 날짜) */
export interface LessonLog {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  content: string; // 수업 내용
  homework: string; // 과제
  memo: string; // 특이사항·태도
  parentNotice: string; // 가정 알림문 (학부모께 보낼 글)
}

/** 관리자 설정 (운영하면서 바뀔 수 있는 값) */
export interface Settings {
  academyName: string;
  academyPhone: string;
  /** 수납일 며칠 전부터 알림 대상으로 볼지 (D-n) */
  notifyDaysBefore: number;
  /** 결제선생 연동 */
  payssamEnabled: boolean;
  payssamMember: string; // 파트너 사용자 코드
  payssamMerchant: string; // 파트너 매장 코드
  billMessage: string; // 청구서 안내 문구
  billExpireDays: number; // 청구서 유효기간(일)
  /** 상담 경로 선택지 */
  consultChannels: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  academyName: "",
  academyPhone: "",
  notifyDaysBefore: 5,
  payssamEnabled: false,
  payssamMember: "",
  payssamMerchant: "",
  billMessage: "안녕하세요, {학원명}입니다. {학생} 학생의 {월} 수강료 청구서를 보내드립니다.",
  billExpireDays: 7,
  consultChannels: ["전화", "방문", "지인 소개", "온라인(블로그·SNS)", "기타"],
};

export interface AppData {
  teachers: Teacher[];
  classes: ClassRoom[];
  students: Student[];
  attendance: AttendanceRecord[];
  payments: Payment[];
  notices: Notice[];
  consultations: Consultation[];
  lessonLogs: LessonLog[];
  settings: Settings;
}
