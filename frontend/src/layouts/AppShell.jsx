import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import SideNav from './SideNav';
import UserMenu from './UserMenu';
import useTrackAccess from '@/hooks/useTrackAccess';

/**
 * 로그인 후 공통 레이아웃 (기존 app-shell.js 의 mountShell)
 * 좌측 메뉴 + 상단바 + 본문(Outlet). 클래스명은 app-shell.css 를 그대로 쓰기 위해 기존과 같게 유지
 */

// 사이드바 접힘 저장 키 (기존 화면과 공유)
const SIDEBAR_KEY = 'fd-shell-collapsed';

export default function AppShell() {
  const { me, refresh, logout } = useAuth();
  // 화면 이동 시 접속 기록
  useTrackAccess(me.menuList);
  // 모바일 메뉴 열림
  const [navOpen, setNavOpen] = useState(false);
  // 데스크톱 사이드바 접힘 (처음 한 번만 localStorage 에서 읽는다)
  const [collapsed, setCollapsed] = useState(function () {
    try { return localStorage.getItem(SIDEBAR_KEY) === '1'; } catch (e) { return false; }
  });

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch (e) {}
  }

  const shellClass = 'app-shell' + (navOpen ? ' nav-open' : '') + (collapsed ? ' sidebar-collapsed' : '');

  return (
    <div className={shellClass}>
      <aside className="app-sidebar">
        <SideNav menuTree={me.menuTree} onNavigate={() => setNavOpen(false)} onLogout={logout} />
      </aside>
      <div className="app-main">
        <div className="app-topbar">
          <button type="button" className="app-menu-btn" aria-label="메뉴 열기" onClick={() => setNavOpen(!navOpen)}>☰</button>
          <button
            type="button"
            className="app-side-toggle"
            aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
            title={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
            aria-expanded={!collapsed}
            onClick={toggleCollapsed}
          >
            {collapsed ? '›' : '‹'}
          </button>
          <div className="app-topbar-title">FlowDesk</div>
          <div className="app-topbar-spacer"></div>
          <UserMenu me={me} onRefresh={refresh} onLogout={logout} />
        </div>
        {/* 주소에 맞는 화면(HomePage 등)이 여기에 그려진다 */}
        <Outlet />
      </div>
      <div className="app-nav-backdrop" onClick={() => setNavOpen(false)}></div>
    </div>
  );
}
