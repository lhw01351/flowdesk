/**
 * 달력 칸 계산 (홈의 인바디 캘린더 · 리마인드 미니 캘린더 공용)
 * 앞뒤 달 날짜로 빈칸을 채워 7의 배수 칸을 만든다.
 */
export const DOWS = ['일', '월', '화', '수', '목', '금', '토'];

export function pad2(n) { return String(n).padStart(2, '0'); }
export function ymd(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
export function todayYmd() {
  const n = new Date();
  return ymd(n.getFullYear(), n.getMonth(), n.getDate());
}

/**
 * @param year  연도
 * @param month 0~11
 * @returns [{ key, day, other, date }]  date 는 이번 달 칸만 'yyyy-MM-dd'
 */
export function monthCells(year, month) {
  const startDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push({ key: 'p' + i, day: prevDays - startDow + i + 1, other: true, date: null });
  for (let i = 1; i <= daysInMonth; i++) cells.push({ key: 'd' + i, day: i, other: false, date: ymd(year, month, i) });
  let next = 1;
  while (cells.length % 7 !== 0) cells.push({ key: 'n' + next, day: next++, other: true, date: null });
  return cells;
}

/** 월 이동 → { year, month } */
export function shiftYm(year, month, delta) {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}
