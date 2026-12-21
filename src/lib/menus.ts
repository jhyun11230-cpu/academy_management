export const MENUS = [
  { href: "/", label: "대시보드", icon: "🏠", desc: "오늘 현황을 한눈에" },
  { href: "/students", label: "원생 관리", icon: "🎒", desc: "원생 등록·수정·검색" },
  { href: "/consultations", label: "상담 관리", icon: "💬", desc: "상담 기록·내용·입회 전환" },
  { href: "/classes", label: "반(수업) 관리", icon: "📚", desc: "반 개설, 시간표, 수강생, 수업일지" },
  { href: "/attendance", label: "출결 관리", icon: "✅", desc: "날짜별·반별 출석 체크" },
  { href: "/payments", label: "수납 관리(월별)", icon: "💳", desc: "월 수강료 일괄 청구·납부·미납" },
  { href: "/payments-by-student", label: "수납 관리(학생별)", icon: "📅", desc: "학생별 수납일·D-day·납부 알림" },
  { href: "/teachers", label: "강사 관리", icon: "🧑‍🏫", desc: "강사 정보와 담당 반" },
  { href: "/admin", label: "관리자", icon: "⚙️", desc: "학원 정보·결제 연동·운영 설정" },
] as const;
