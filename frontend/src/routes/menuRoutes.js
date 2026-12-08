/**
 * 메뉴 키(fd_menu.menu_key) → React 화면 경로
 * - 여기에 등록된 메뉴만 React 화면으로 열리고, 나머지는 기존 HTML(page)로 이동한다.
 * - 화면을 하나 옮길 때마다 이 표에 한 줄 + App.jsx 에 Route 한 줄을 추가한다.
 */
export const MENU_ROUTES = {
  home: '/',
  remind: '/remind',
  schedule: '/schedule',
  health: '/inbody',
  access: '/access',
  users: '/users',
  menus: '/menus',
  chatfiles: '/chat-files',
  cx: '/inquiries'
};

/** React 로 옮긴 메뉴면 경로, 아니면 null */
export function reactPathOf(menuKey) {
  return Object.prototype.hasOwnProperty.call(MENU_ROUTES, menuKey) ? MENU_ROUTES[menuKey] : null;
}

/** 현재 경로 → 메뉴 키 (접속 기록·메뉴 권한 확인용). 없으면 null */
export function menuKeyOfPath(pathname) {
  const path = pathname.replace(/\/$/, '') || '/';
  const keys = Object.keys(MENU_ROUTES);
  for (let i = 0; i < keys.length; i++) {
    if (MENU_ROUTES[keys[i]] === path) return keys[i];
  }
  return null;
}
