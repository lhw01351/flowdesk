import { apiFetch } from '@/api/client';

/** 인바디 API (InbodyController: /api/inbody) */

/** 기록 목록. path 는 withOwner('/inbody', owner, me) 로 대상 사용자를 붙여서 넘긴다 */
export function fetchRecords(path) {
  return apiFetch(path);
}

export function saveRecord(id, body) {
  return id
    ? apiFetch('/inbody/' + encodeURIComponent(id), { method: 'PUT', body })
    : apiFetch('/inbody', { method: 'POST', body });
}

export function deleteRecord(id) {
  return apiFetch('/inbody/' + encodeURIComponent(id), { method: 'DELETE' });
}
