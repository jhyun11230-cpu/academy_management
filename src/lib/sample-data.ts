// 화면 확인용 샘플 데이터 (실제 학생 정보 아님)
// Supabase 연결 전까지 이 데이터로 화면을 확인합니다.
import { DEFAULT_SETTINGS, type AppData, type AttendanceRecord, type AttendanceStatus, type ClassRoom, type Consultation, type LessonLog, type Payment, type Student, type Teacher } from "./types";
import { addDays, addMonths, thisMonth, today, weekdayOf } from "./utils";

export function createSampleData(): AppData {
  const t = today();
  const month = thisMonth();
  const prevMonth = addMonths(month, -1);

  const teachers: Teacher[] = [
    { id: "t1", name: "김지은", subject: "수학", phone: "010-2345-1001", hiredAt: "2023-03-02", memo: "초·중등 수학 담당" },
    { id: "t2", name: "박민수", subject: "영어", phone: "010-2345-1002", hiredAt: "2024-01-08", memo: "" },
    { id: "t3", name: "이서연", subject: "국어", phone: "010-2345-1003", hiredAt: "2022-09-01", memo: "고등부 담당" },
    { id: "t4", name: "최현우", subject: "과학", phone: "010-2345-1004", hiredAt: "2025-03-03", memo: "" },
  ];

  const classes: ClassRoom[] = [
    { id: "c1", name: "초등 수학 기초반", subject: "수학", teacherId: "t1", days: ["월", "수", "금"], startTime: "15:00", endTime: "16:30", fee: 250000, memo: "" },
    { id: "c2", name: "중등 수학 심화반", subject: "수학", teacherId: "t1", days: ["화", "목"], startTime: "18:00", endTime: "20:00", fee: 320000, memo: "" },
    { id: "c3", name: "중등 영어 문법반", subject: "영어", teacherId: "t2", days: ["월", "수"], startTime: "17:00", endTime: "18:30", fee: 280000, memo: "" },
    { id: "c4", name: "고등 국어 독해반", subject: "국어", teacherId: "t3", days: ["화", "목", "토"], startTime: "19:00", endTime: "21:00", fee: 350000, memo: "" },
    { id: "c5", name: "중등 과학 탐구반", subject: "과학", teacherId: "t4", days: ["금"], startTime: "17:00", endTime: "19:00", fee: 200000, memo: "" },
  ];

  // [이름, 학년, 학교, 수강반, 상태, 등록일(오늘로부터 며칠 전)]
  const raw: [string, string, string, string[], Student["status"], number][] = [
    ["강하늘", "초5", "햇빛초", ["c1"], "재원", 420],
    ["윤서아", "초6", "햇빛초", ["c1"], "재원", 300],
    ["정도윤", "초6", "푸른초", ["c1"], "재원", 3],
    ["한지호", "초5", "푸른초", ["c1"], "휴원", 250],
    ["오예린", "중1", "새솔중", ["c2", "c3"], "재원", 500],
    ["서민준", "중2", "새솔중", ["c2", "c3", "c5"], "재원", 380],
    ["장하린", "중2", "한빛중", ["c2", "c5"], "재원", 200],
    ["임시우", "중3", "한빛중", ["c2", "c3"], "재원", 150],
    ["배수아", "중1", "새솔중", ["c3", "c5"], "재원", 8],
    ["신유준", "중3", "한빛중", ["c3"], "퇴원", 600],
    ["조은채", "고1", "미래고", ["c4"], "재원", 340],
    ["홍지안", "고2", "미래고", ["c4"], "재원", 410],
    ["문태윤", "고2", "바다고", ["c4"], "재원", 90],
    ["권나연", "고3", "바다고", ["c4"], "재원", 700],
    ["황준서", "중2", "한빛중", ["c5"], "재원", 45],
    ["노가은", "초6", "햇빛초", ["c1"], "재원", 120],
  ];

  const students: Student[] = raw.map(([name, grade, school, classIds, status, daysAgo], i) => ({
    id: `s${i + 1}`,
    name,
    grade,
    school,
    phone: `010-${3100 + i}-${String(4200 + i * 37).padStart(4, "0")}`,
    parentName: `${name[0]}○○ (보호자)`,
    parentPhone: `010-${5200 + i}-${String(7300 + i * 53).padStart(4, "0")}`,
    classIds,
    status,
    enrolledAt: addDays(t, -daysAgo),
    // 수납일: 오늘 기준 며칠 앞뒤로 흩어 놓아 D-day 화면을 확인할 수 있게 함
    payDay: Number(addDays(t, ((i * 3) % 28) - 4).slice(8)),
    customFee: null,
    feeNote: "",
    memo: "",
  }));

  // 수강료 조정 예시: 형제 할인, 신규 등록 프로모션
  students[5] = { ...students[5], customFee: 720000, feeNote: "형제 할인 10% (장하린과 형제)" };
  students[8] = { ...students[8], customFee: 400000, feeNote: "신규 등록 프로모션 (3개월)" };

  const active = students.filter((s) => s.status === "재원");

  // 최근 6일간 출결 기록 (오늘은 비워 둬서 직접 체크해 볼 수 있게)
  const attendance: AttendanceRecord[] = [];
  for (let back = 1; back <= 6; back++) {
    const date = addDays(t, -back);
    const wd = weekdayOf(date);
    classes.forEach((c, ci) => {
      if (!c.days.includes(wd)) return;
      active
        .filter((s) => s.classIds.includes(c.id))
        .forEach((s, si) => {
          const n = (si * 7 + back * 3 + ci) % 13;
          const status: AttendanceStatus = n === 0 ? "결석" : n === 1 ? "지각" : n === 2 && back % 2 === 0 ? "조퇴" : "출석";
          attendance.push({ id: `a-${date}-${c.id}-${s.id}`, date, classId: c.id, studentId: s.id, status });
        });
    });
  }

  // 수납: 지난달은 전원 완납, 이번 달은 일부 미납
  const feeOf = (s: Student) =>
    s.customFee ?? s.classIds.reduce((sum, id) => sum + (classes.find((c) => c.id === id)?.fee ?? 0), 0);
  const methods = ["카드", "계좌이체", "현금"] as const;
  const payments: Payment[] = [];
  active.forEach((s, i) => {
    payments.push({
      id: `p-${prevMonth}-${s.id}`, studentId: s.id, month: prevMonth, amount: feeOf(s),
      paid: true, paidAt: `${prevMonth}-0${1 + (i % 9)}`, method: methods[i % 3], memo: "",
    });
    const paid = i % 3 !== 0;
    const paidAtRaw = `${month}-0${1 + (i % 9)}`;
    payments.push({
      id: `p-${month}-${s.id}`, studentId: s.id, month, amount: feeOf(s),
      paid, paidAt: paid ? (paidAtRaw > t ? t : paidAtRaw) : "", method: paid ? methods[i % 3] : "", memo: "",
    });
  });

  // 상담 기록: 입회 전환 1건(정도윤), 진행 중·미입회 섞어서
  const consultations: Consultation[] = [
    {
      id: "cs1", date: addDays(t, -5), name: "정도윤", grade: "초6", school: "푸른초", parentName: "정○○", phone: "010-5202-7406",
      channel: "지인 소개", subject: "수학", content: "중학 수학 선행 희망. 연산 실수가 잦음. 주 3회 가능.",
      result: "입회", resultMemo: "초등 수학 기초반 배정", followUpDate: "", studentId: "s3",
    },
    {
      id: "cs2", date: addDays(t, -2), name: "김도현", grade: "중2", school: "한빛중", parentName: "김○○", phone: "010-6100-2233",
      channel: "전화", subject: "영어", content: "내신 대비 문법 보강 원함. 현재 다른 학원 다니는 중, 비교 후 결정 예정.",
      result: "상담중", resultMemo: "", followUpDate: addDays(t, 2), studentId: "",
    },
    {
      id: "cs3", date: addDays(t, -1), name: "이수빈", grade: "고1", school: "미래고", parentName: "이○○", phone: "010-6100-4455",
      channel: "온라인(블로그·SNS)", subject: "국어", content: "모의고사 독해 시간 부족. 토요일 수업 희망. 레벨테스트 예약.",
      result: "상담중", resultMemo: "", followUpDate: addDays(t, 1), studentId: "",
    },
    {
      id: "cs4", date: addDays(t, -12), name: "박서윤", grade: "중1", school: "새솔중", parentName: "박○○", phone: "010-6100-7788",
      channel: "방문", subject: "수학·과학", content: "두 과목 함께 수강 문의. 시간표가 맞지 않음.",
      result: "미입회", resultMemo: "희망 시간대(평일 오후 4시) 반 없음", followUpDate: "", studentId: "",
    },
  ];

  // 수업일지: 중등 수학 심화반 원생 일부
  const lessonLogs: LessonLog[] = [
    { id: "l1", classId: "c2", studentId: "s5", date: addDays(t, -6), content: "일차방정식 활용 문제 풀이", homework: "교재 42~45쪽", memo: "집중도 좋음", parentNotice: "" },
    { id: "l2", classId: "c2", studentId: "s5", date: addDays(t, -1), content: "연립방정식 개념", homework: "교재 46~48쪽", memo: "", parentNotice: "" },
    { id: "l3", classId: "c2", studentId: "s6", date: addDays(t, -1), content: "연립방정식 개념", homework: "교재 46~48쪽", memo: "지난 과제 미제출 → 보호자 연락 필요", parentNotice: "" },
  ];

  return {
    teachers,
    classes,
    students,
    attendance,
    payments,
    notices: [
      { id: "n1", date: addDays(t, -2), content: "다음 주 금요일 중등부 단원평가 실시" },
      { id: "n2", date: addDays(t, -5), content: "겨울방학 특강 시간표 안내문 발송 예정" },
    ],
    consultations,
    lessonLogs,
    settings: { ...DEFAULT_SETTINGS, academyName: "샘플 학원" },
  };
}
