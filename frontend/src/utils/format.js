/** 표시용 포맷 함수 모음 */

/** 숫자 소수점 고정. null 이면 '-' */
export function fmtNum(n, digits) {
  return n == null ? '-' : Number(n).toFixed(digits == null ? 1 : digits);
}

/** 바이트 → B / KB / MB */
export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  if (v < 1048576) return (v / 1024).toFixed(1) + ' KB';
  return (v / 1048576).toFixed(1) + ' MB';
}

/** 사용자 표시 라벨: '이름 (아이디)' */
export function userLabel(u) {
  return u.displayName ? u.displayName + ' (' + u.username + ')' : u.username;
}
