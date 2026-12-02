import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { legacyUrl } from '@/config/env';
import { reactPathOf } from '@/routes/menuRoutes';

/**
 * 좌측 메뉴 (기존 app-shell.js 의 buildNavHtml / renderNavNode)
 * - 서버가 준 menuTree(대·중·소)를 그대로 그린다.
 * - React 로 옮긴 메뉴는 NavLink(새로고침 없이 이동), 아니면 기존 HTML 로 <a> 이동
 */

// 펼친 그룹 저장 키 (기존 화면과 같은 키를 써서 상태 공유)
const NAV_OPEN_KEY = 'fd-nav-open';

function loadOpenGroups() {
  try { return JSON.parse(localStorage.getItem(NAV_OPEN_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function saveOpenGroups(map) {
  try { localStorage.setItem(NAV_OPEN_KEY, JSON.stringify(map)); } catch (e) {}
}

export default function SideNav({ menuTree, onNavigate, onLogout }) {
  // 펼친 그룹 { 그룹id: true }
  const [openMap, setOpenMap] = useState(loadOpenGroups);

  /** 그룹 펼침/접힘 토글 */
  function toggleGroup(id) {
    // [React 개념] state 는 직접 고치지 않고 새 객체를 만들어 set 한다
    const next = { ...openMap };
    if (next[id]) delete next[id]; else next[id] = true;
    setOpenMap(next);
    saveOpenGroups(next);
  }

  return (
    <>
      <div className="app-brand">
        <div className="app-brand-label">MY WORKSPACE</div>
        <div className="app-brand-title">FlowDesk</div>
        <div className="app-brand-sub">업무와 루틴을 한곳에서</div>
      </div>
      <nav className="app-nav">
        <div className="app-nav-section">Menu</div>
        {/* [React 개념] 배열은 map 으로 그리고, 각 항목에 고유한 key 를 준다 */}
        {(menuTree || []).map((node) => (
          <NavNode
            key={node.menuId || node.key}
            node={node}
            openMap={openMap}
            onToggle={toggleGroup}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <div className="app-sidebar-foot">
        <button type="button" className="app-sidebar-logout" title="로그아웃" aria-label="로그아웃" onClick={onLogout}>
          <span className="app-nav-ico">OUT</span>
          <span className="app-nav-text">로그아웃</span>
        </button>
      </div>
    </>
  );
}

/**
 * 메뉴 한 칸. 자식이 있으면 그룹, 없으면 링크
 * [React 개념] 재귀 컴포넌트: 그룹 안에서 다시 NavNode 를 그려서 깊이에 상관없이 트리를 표현
 */
function NavNode({ node, openMap, onToggle, onNavigate }) {
  const children = node.children || [];
  const isLeaf = node.isLeaf !== false && children.length === 0;

  if (isLeaf) {
    const ico = node.icon || node.key || '';
    const label = node.name || node.key;
    const reactPath = reactPathOf(node.key);

    // React 화면: 현재 주소와 같으면 NavLink 가 active 클래스를 붙여준다
    if (reactPath !== null) {
      return (
        <NavLink to={reactPath} end className="app-nav-link app-nav-leaf" onClick={onNavigate}>
          <span className="app-nav-ico">{ico}</span>
          <span className="app-nav-text">{label}</span>
        </NavLink>
      );
    }
    // 아직 옮기지 않은 화면: 기존 HTML 로 이동
    const page = node.page || ((node.key || '') + '.html');
    return (
      <a href={legacyUrl(page)} className="app-nav-link app-nav-leaf">
        <span className="app-nav-ico">{ico}</span>
        <span className="app-nav-text">{label}</span>
      </a>
    );
  }

  const id = node.menuId || node.key;
  const open = !!openMap[id];
  return (
    <div className={'app-nav-group' + (open ? ' open' : '')}>
      <button type="button" className="app-nav-toggle" aria-expanded={open} onClick={() => onToggle(id)}>
        <span className="app-nav-ico">{node.icon || '▾'}</span>
        <span className="app-nav-text">{node.name || node.key}</span>
        <span className="app-nav-chevron">▾</span>
      </button>
      <div className="app-nav-children">
        {children.map((ch) => (
          <NavNode
            key={ch.menuId || ch.key}
            node={ch}
            openMap={openMap}
            onToggle={onToggle}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  );
}
