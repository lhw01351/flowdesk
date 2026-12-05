import { apiFetch } from '@/api/client';

/** 메뉴 관리 API (FdMenuController: /api/menus) — 권한 01 */

export function fetchMenus() {
  return apiFetch('/menus');
}

export function fetchAuths() {
  return apiFetch('/auths');
}

export function saveMenu(menuId, body) {
  return apiFetch('/menus/' + encodeURIComponent(menuId), { method: 'PUT', body });
}
