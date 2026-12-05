import { apiFetch } from '@/api/client';

/** 리마인드 API (ReminderController: /api/reminders) — 로그인 사용자 본인 일정만 */

/** 월별 목록. 응답 { list: [...] } */
export function fetchMonth(year, month) {
  return apiFetch('/reminders?year=' + year + '&month=' + month);
}

/** 등록(id 없음) 또는 수정(id 있음) */
export function saveReminder(id, body) {
  return id
    ? apiFetch('/reminders/' + encodeURIComponent(id), { method: 'PUT', body })
    : apiFetch('/reminders', { method: 'POST', body });
}

export function deleteReminder(id) {
  return apiFetch('/reminders/' + encodeURIComponent(id), { method: 'DELETE' });
}
