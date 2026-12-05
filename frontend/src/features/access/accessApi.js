import { apiFetch } from '@/api/client';

/** 로그인 로그 API (AccessLogController: /api/access-logs) — 조회·삭제는 관리자 */

/** 조회. params: { from, to, user, eventType } (빈 값은 보내지 않음) */
export function fetchLogs(params) {
  const q = Object.keys(params)
    .filter((k) => params[k])
    .map((k) => k + '=' + encodeURIComponent(params[k]))
    .join('&');
  return apiFetch('/access-logs' + (q ? '?' + q : ''));
}

/** 선택 삭제. 응답 { deleted } */
export function deleteLogs(ids) {
  return apiFetch('/access-logs/delete', { method: 'POST', body: { ids } });
}

/** 전체 삭제. 응답 { deleted } */
export function deleteAllLogs() {
  return apiFetch('/access-logs/delete-all', { method: 'POST', body: {} });
}

/** 필터용 사용자 목록 (회원 API) */
export function fetchUsers() {
  return apiFetch('/users');
}
