import { apiFetch } from '@/api/client';
import { API_BASE } from '@/config/env';

/** 문의 트래커 API (InquiryController: /api/inquiries) */

/** 목록. path 는 withOwner('/inquiries', ...) 로 ?user= 가 붙어 올 수 있다 */
export function fetchInquiries(path) {
  return apiFetch(path);
}

/** 등록(id 없음) 또는 수정 */
export function saveInquiry(id, body) {
  return id
    ? apiFetch('/inquiries/' + encodeURIComponent(id), { method: 'PUT', body: { ...body, id } })
    : apiFetch('/inquiries', { method: 'POST', body });
}

export function deleteInquiry(id) {
  return apiFetch('/inquiries/' + encodeURIComponent(id), { method: 'DELETE' });
}

/** CSV 복원: 선택 사용자 데이터를 통째로 교체 → { imported } */
export function importInquiries(list, createUser) {
  return apiFetch('/inquiries/import', { method: 'POST', body: { replace: true, list, createUser: createUser || undefined } });
}

/** CSV 다운로드 주소 (브라우저 이동으로 받는다). path 는 withOwner 적용된 '/inquiries/export.csv' */
export function exportCsvUrl(path) {
  return API_BASE + path;
}
