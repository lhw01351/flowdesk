/**
 * 날짜 유틸 (기존 app-shell.js 의 cxToday / cxPadDate / cxLastNDays / cxInRange)
 * 서버와 주고받는 날짜는 모두 'YYYY-MM-DD' 문자열
 */

/** Date → 'YYYY-MM-DD' */
export function padDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

/** 오늘 'YYYY-MM-DD' */
export function today() {
  return padDate(new Date());
}

/** 오늘 포함 최근 n일 { from, to } */
export function lastNDays(n) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (n - 1));
  return { from: padDate(start), to: padDate(end) };
}

/** dateStr(앞 10자리)이 from~to 안인지 */
export function inRange(dateStr, from, to) {
  if (!dateStr) return false;
  const d = String(dateStr).substring(0, 10);
  return d >= from && d <= to;
}
