import { apiFetch } from '@/api/client';

/**
 * 인증 API (AuthController: /api/auth)
 * 화면 컴포넌트는 fetch 를 직접 쓰지 않고 이 함수들만 호출한다.
 */

/** 로그인. 성공 시 사용자 정보 + 메뉴(menus, menuList, menuTree) 반환 */
export function login(form) {
  return apiFetch('/auth/login', { method: 'POST', body: form, skipAuthRedirect: true });
}

/** 로그아웃 */
export function logout() {
  return apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
}

/** 현재 세션 사용자. 미로그인이면 ApiError(401) */
export function fetchMe() {
  return apiFetch('/auth/me', { skipAuthRedirect: true });
}
