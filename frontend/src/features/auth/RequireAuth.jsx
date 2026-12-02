import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * 로그인해야 볼 수 있는 화면을 감싸는 가드 (기존 cxRequireAuth 역할)
 * - 세션 확인 중이면 잠시 대기 화면
 * - 미로그인이면 /login 으로 이동하고, 로그인 후 돌아올 주소(from)를 넘긴다
 */
export default function RequireAuth() {
  const { me, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="fd-content">세션 확인 중…</div>;
  }
  if (!me) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  // [React Router 개념] Outlet: 이 가드 아래에 등록된 자식 화면이 그려지는 자리
  return <Outlet />;
}
