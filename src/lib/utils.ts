const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" (한국 시간 기준, 내 컴퓨터 시간대 사용) */
export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function today(): string {
  return toDateStr(new Date());
}

export function thisMonth(): string {
  return today().slice(0, 7);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + delta);
  return toDateStr(d);
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** "2026-12-20" → "일" */
export function weekdayOf(dateStr: string): string {
  return DAY_NAMES[parseDate(dateStr).getDay()];
}

/** "2026-12-20" → "2026년 12월 20일 (일)" */
export function formatDateKo(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 (${weekdayOf(dateStr)})`;
}

/** "2026-12" → "2026년 12월" */
export function formatMonthKo(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}년 ${m}월`;
}

export function won(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}

/** 숫자만 입력해도 010-1234-5678 형태로 자동 변환 */
export function formatPhone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

/** 요일 배열을 월~일 순서로 정렬 */
export function sortDays(days: string[]): string[] {
  const order = ["월", "화", "수", "목", "금", "토", "일"];
  return [...days].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/** 두 날짜 사이 일수 (to - from). "2026-12-25" - "2026-12-20" = 5 */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000);
}

/** 해당 월의 수납일 날짜. 31일인데 그 달이 30일까지면 말일로 맞춤 */
export function dueDateOf(payDay: number, month: string): string {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${month}-${pad(Math.min(payDay, last))}`;
}

/** D-day 표시: 5 → "D-5", 0 → "D-day", -3 → "D+3" */
export function ddayLabel(days: number): string {
  return days === 0 ? "D-day" : days > 0 ? `D-${days}` : `D+${-days}`;
}
