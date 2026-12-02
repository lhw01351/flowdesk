import { Route, Routes } from 'react-router-dom';
import RequireAuth from '@/features/auth/RequireAuth';
import LoginPage from '@/features/auth/LoginPage';
import AppShell from '@/layouts/AppShell';
import HomePage from '@/features/home/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';

/**
 * 주소(URL) → 화면 연결표
 * - /login        : 로그인 (공개)
 * - 그 외          : RequireAuth(로그인 확인) → AppShell(메뉴·상단바) → 각 화면
 * 화면을 옮길 때마다 AppShell 아래에 Route 를 추가하고 routes/menuRoutes.js 에도 등록한다.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
