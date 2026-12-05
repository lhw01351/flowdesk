import { apiFetch } from '@/api/client';

/** 홈 화면 API — 인바디 요약(InbodyController) · 채팅(ChatController) */

/** 인바디 요약 → { owner, list } . path 는 withOwner('/inbody/summary', ...) */
export function fetchInbodySummary(path) {
  return apiFetch(path);
}

/** 최근 채팅 메시지 (오래된 것 → 최신 순) */
export function fetchChatMessages(limit = 80) {
  return apiFetch('/chat/messages?limit=' + limit);
}

/** 웹소켓이 끊겼을 때 HTTP 로 전송 → 저장된 메시지 */
export function sendChatMessage(payload) {
  return apiFetch('/chat/send', { method: 'POST', body: payload });
}

/** 첨부 업로드 → { id, url, originalName, contentType, sizeBytes } */
export function uploadChatFile(file, name) {
  const fd = new FormData();
  fd.append('file', file, name);
  return apiFetch('/chat/upload', { method: 'POST', body: fd });
}

export function updateChatMessage(id, text) {
  return apiFetch('/chat/messages/' + encodeURIComponent(id), { method: 'PUT', body: { text } });
}

export function deleteChatMessage(id) {
  return apiFetch('/chat/messages/' + encodeURIComponent(id), { method: 'DELETE' });
}
