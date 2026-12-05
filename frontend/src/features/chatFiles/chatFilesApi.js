import { apiFetch } from '@/api/client';
import { CONTEXT_PATH } from '@/config/env';

/** 채팅 첨부 관리 API (ChatController: /api/chat/admin/attachments) — 권한 01 */

/** → { stats: { count, totalBytes }, list: [...] } */
export function fetchAttachments() {
  return apiFetch('/chat/admin/attachments');
}

export function deleteAttachment(id) {
  return apiFetch('/chat/admin/attachments/' + encodeURIComponent(id), { method: 'DELETE' });
}

/** 파일 열기 주소 (서버 url 이 없으면 기본 다운로드 경로) */
export function fileUrl(a) {
  return CONTEXT_PATH + (a.url || '/api/chat/files/' + a.id);
}
