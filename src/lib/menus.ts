export const MENUS = [
  { href: "/", label: "대시보드", icon: "🏠", desc: "오늘 현황을 한눈에" },
  { href: "/students", label: "원생 관리", icon: "🎒", desc: "원생 등록·수정·검색" },
  { href: "/classes", label: "반(수업) 관리", icon: "📚", desc: "반 개설, 시간표, 수강생 배정" },
  { href: "/attendance", label: "출결 관리", icon: "✅", desc: "날짜별·반별 출석 체크" },
  { href: "/payments", label: "수납 관리", icon: "💳", desc: "월 수강료 청구·납부·미납" },
  { href: "/teachers", label: "강사 관리", icon: "🧑‍🏫", desc: "강사 정보와 담당 반" },
] as const;
