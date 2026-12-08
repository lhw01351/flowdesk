import { apiFetch } from '@/api/client';

/** 일정 API (ScheduleController: /api/schedules) — 로그인 사용자 본인 일정만 */

/** 월별 목록 (그 달과 겹치는 일정). 응답 { list: [...] } */
export function fetchMonth(year, month) {
  return apiFetch('/schedules?year=' + year + '&month=' + month);
}

/** 등록(id 없음) 또는 수정(id 있음) — 직접 등록한 일정만 수정 가능 */
export function saveSchedule(id, body) {
  return id
    ? apiFetch('/schedules/' + encodeURIComponent(id), { method: 'PUT', body })
    : apiFetch('/schedules', { method: 'POST', body });
}

export function deleteSchedule(id) {
  return apiFetch('/schedules/' + encodeURIComponent(id), { method: 'DELETE' });
}

/** 네이버 캘린더 .ics 가져오기. 응답 { total, inserted, updated, skipped } */
export function importIcs(file) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch('/schedules/import', { method: 'POST', body: form });
}

/** 가져온 네이버 일정 전체 삭제. 응답 { deleted } */
export function deleteImported() {
  return apiFetch('/schedules/imported', { method: 'DELETE' });
}
