import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * 메뉴 권한 가드 (기존 mountShell 의 hasMenu 검사)
 * - 내 메뉴 목록(menuList)에 없는 화면이면 홈으로 보낸다.
 * - 화면만 막는 것이고, 실제 데이터는 서버(AuthFilter)가 API 마다 다시 검사한다.
 */
export default function RequireMenu({ menuKey, children }) {
  const { me } = useAuth();
  const list = me.menuList || [];
  const allowed = list.length
    ? list.some((m) => m.key === menuKey)
    : !!(me.menus && me.menus[menuKey]);
  if (!allowed) {
    return <Navigate to="/" replace />;
  }
  return children;
}
