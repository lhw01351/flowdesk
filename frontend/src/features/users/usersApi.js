import { apiFetch } from '@/api/client';

/** 회원 · 권한 API (AppUserController: /api/users, FdAuthController: /api/auths) — 권한 01 */

export function fetchUsers() {
  return apiFetch('/users');
}

export function fetchAuths() {
  return apiFetch('/auths');
}

/** 등록(id 없음) 또는 수정(id 있음). 수정 시 비밀번호를 빼면 기존 유지 */
export function saveUser(id, body) {
  return id
    ? apiFetch('/users/' + encodeURIComponent(id), { method: 'PUT', body })
    : apiFetch('/users', { method: 'POST', body });
}

export function deleteUser(id) {
  return apiFetch('/users/' + encodeURIComponent(id), { method: 'DELETE' });
}

/** 해당 사용자로 로그인 (세션 전환) */
export function loginAs(id) {
  return apiFetch('/users/' + encodeURIComponent(id) + '/login', { method: 'POST' });
}

/** 프로필 사진 업로드 (multipart) */
export function uploadAvatar(id, blob) {
  const fd = new FormData();
  fd.append('file', blob, 'profile.jpg');
  return apiFetch('/users/' + encodeURIComponent(id) + '/avatar', { method: 'POST', body: fd });
}
