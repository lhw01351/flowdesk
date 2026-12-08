import { Route, Routes } from 'react-router-dom';
import RequireAuth from '@/features/auth/RequireAuth';
import RequireMenu from '@/features/auth/RequireMenu';
import LoginPage from '@/features/auth/LoginPage';
import AppShell from '@/layouts/AppShell';
import HomePage from '@/features/home/HomePage';
import RemindPage from '@/features/reminder/RemindPage';
import SchedulePage from '@/features/schedule/SchedulePage';
import InbodyPage from '@/features/inbody/InbodyPage';
import AccessPage from '@/features/access/AccessPage';
import UsersPage from '@/features/users/UsersPage';
import MenusPage from '@/features/menus/MenusPage';
import ChatFilesPage from '@/features/chatFiles/ChatFilesPage';
import InquiryPage from '@/features/inquiry/InquiryPage';
import NotFoundPage from '@/pages/NotFoundPage';

/**
 * 주소(URL) → 화면 연결표
 * - /login        : 로그인 (공개)
 * - 그 외          : RequireAuth(로그인 확인) → AppShell(메뉴·상단바) → 각 화면
 * - RequireMenu   : 내 메뉴 목록에 없는 화면이면 홈으로 (서버 API 도 따로 막는다)
 * 화면을 추가할 때는 여기 Route 와 routes/menuRoutes.js 를 같이 등록한다.
 */
function menu(key, element) {
  return <RequireMenu menuKey={key}>{element}</RequireMenu>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="inquiries" element={menu('cx', <InquiryPage />)} />
          <Route path="remind" element={menu('remind', <RemindPage />)} />
          <Route path="schedule" element={menu('schedule', <SchedulePage />)} />
          <Route path="inbody" element={menu('health', <InbodyPage />)} />
          <Route path="access" element={menu('access', <AccessPage />)} />
          <Route path="users" element={menu('users', <UsersPage />)} />
          <Route path="menus" element={menu('menus', <MenusPage />)} />
          <Route path="chat-files" element={menu('chatfiles', <ChatFilesPage />)} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
