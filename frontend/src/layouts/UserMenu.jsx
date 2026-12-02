import { useEffect, useRef, useState } from 'react';
import { CONTEXT_PATH } from '@/config/env';

/**
 * 상단 우측 사용자 영역 (기존 app-shell.js 의 buildUserAreaHtml / bindUserArea 를 단순화)
 * - 이름·세션 남은 시간 표시, 클릭하면 드롭다운(세션 연장 · 로그아웃)
 */
export default function UserMenu({ me, onRefresh, onLogout }) {
  const [open, setOpen] = useState(false);
  // [React 개념] useRef: 다시 그려도 유지되는 값. 여기서는 DOM 요소(바깥 클릭 판별용)를 담는다
  const areaRef = useRef(null);

  // 드롭다운이 열려 있을 때만 바깥 클릭 · ESC 로 닫기
  useEffect(function () {
    if (!open) return undefined;
    function onClick(e) {
      if (areaRef.current && !areaRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    // [React 개념] cleanup: 닫히거나 화면을 떠날 때 등록한 이벤트를 해제 (중복 등록 방지)
    return function () {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const name = me.displayName || me.username || '';
  const sub = me.username + (me.authCd ? ' · ' + me.authCd : '');
  const remain = formatSessionRemain(me.sessionRemainingSec);

  return (
    <div className={'app-user-area' + (open ? ' open' : '')} ref={areaRef}>
      <button type="button" className="app-user-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="app-user-avatar">
          {me.avatarUrl
            ? <img className="app-user-avatar-img" src={CONTEXT_PATH + me.avatarUrl} alt="" />
            : <span className="app-user-avatar-letter">{initialOf(name)}</span>}
        </span>
        <span className="app-user-meta">
          <span className="app-user-name">{name}</span>
          <span className="app-user-session">{remain}</span>
        </span>
        <span className="app-user-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="app-user-drop">
          <div className="app-user-drop-head">
            <div className="app-user-drop-name">{name}</div>
            <div className="app-user-drop-sub">{sub}</div>
            <div className="app-user-drop-session-row">
              <div className="app-user-drop-session">{remain}</div>
              <button type="button" className="app-user-session-refresh" title="세션 연장" aria-label="세션 연장" onClick={onRefresh}>↻</button>
            </div>
          </div>
          <button type="button" className="app-user-logout" onClick={onLogout}>로그아웃</button>
        </div>
      )}
    </div>
  );
}

/** 이름 첫 글자 (아바타 없을 때) */
function initialOf(name) {
  return String(name || '?').trim().charAt(0).toUpperCase() || '?';
}

/** 세션 남은 시간 문구 (기존 formatSessionRemain 과 동일) */
function formatSessionRemain(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  if (s <= 0) return '세션 만료';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return '남은 ' + h + '시간 ' + m + '분';
  if (m > 0) return '남은 ' + m + '분';
  return '남은 1분 미만';
}
