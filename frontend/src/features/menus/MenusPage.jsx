import { useCallback, useEffect, useRef, useState } from 'react';
import Notice from '@/components/Notice';
import { fetchAuths, fetchMenus, saveMenu } from './menusApi';
import './MenusPage.css';

/**
 * 메뉴 관리 (기존 menus.html) — 권한 01
 * 메뉴 명칭·계층·정렬·허용 권한을 수정한다. (등록/삭제 없음, 수정만)
 * 변경은 재로그인 시 왼쪽 메뉴에 반영된다. (메뉴 목록은 로그인 때 세션에 담기 때문)
 *
 * [React 개념] 다중 선택 select
 * - <select multiple value={배열}> 로 선택값을 배열 state 와 연결한다.
 */

function levelLabel(lv) {
  if (lv === 1) return '대';
  if (lv === 2) return '중';
  if (lv === 3) return '소';
  return String(lv == null ? '-' : lv);
}

/** 서버 메뉴 → 폼 값 */
function toForm(m) {
  return {
    menuNm: m.menuNm || '',
    menuLevel: String(m.menuLevel || 1),
    upMenuId: m.upMenuId || '',
    isLeaf: m.isLeaf || (m.pageUrl ? 'Y' : 'N'),
    sortOrder: m.sortOrder != null ? String(m.sortOrder) : '0',
    icon: m.icon || '',
    useYn: m.useYn || 'Y',
    restrictedYn: m.restrictedYn || 'N',
    guideComment: m.guideComment || m.note || '',
    authCds: m.authCds || []
  };
}

export default function MenusPage() {
  const [menus, setMenus] = useState([]);
  const [auths, setAuths] = useState([]);
  const [editing, setEditing] = useState(null); // 수정 중인 메뉴 (null 이면 패널 숨김)
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({ type: 'error', text: '' });
  const panelRef = useRef(null);

  /** 메뉴·권한 목록 다시 읽기. 읽은 메뉴 목록을 돌려준다 */
  const load = useCallback(async function () {
    try {
      const [m, a] = await Promise.all([fetchMenus(), fetchAuths()]);
      const list = Array.isArray(m) ? m : [];
      setMenus(list);
      setAuths(Array.isArray(a) ? a : []);
      return list;
    } catch (e) {
      setMsg({ type: 'error', text: e.message || '목록 조회 실패' });
      return [];
    }
  }, []);

  useEffect(function () { load(); }, [load]);

  // 패널이 열리면 화면 안으로 스크롤
  useEffect(function () {
    if (editing && panelRef.current) panelRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [editing]);

  function openEdit(m) {
    setEditing(m);
    setForm(toForm(m));
    setMsg({ type: 'error', text: '' });
  }

  function setField(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    const order = Number(form.sortOrder || 0);
    const payload = {
      menuNm: form.menuNm.trim(),
      menuLevel: Number(form.menuLevel || 1),
      upMenuId: form.upMenuId,
      isLeaf: form.isLeaf,
      sortOrder: order,
      realOrder: order,
      icon: form.icon.trim(),
      useYn: form.useYn,
      restrictedYn: form.restrictedYn,
      guideComment: form.guideComment.trim(),
      authCds: form.authCds
    };
    if (!payload.menuNm) { setMsg({ type: 'error', text: '메뉴 명칭을 입력해주세요.' }); return; }
    try {
      await saveMenu(editing.menuId, payload);
      const list = await load();
      const updated = list.find((x) => x.menuId === editing.menuId);
      if (updated) openEdit(updated);
      setMsg({ type: 'ok', text: '저장되었습니다. 재로그인 시 메뉴에 반영됩니다.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || '저장에 실패했습니다.' });
    }
  }

  return (
    <div className="menus-page">
      <header className="fd-header">
        <div className="fd-header-label">MENUS</div>
        <div className="fd-header-title">메뉴 관리</div>
        <div className="fd-header-sub">{menus.length}개 메뉴 · 권한 {auths.length}종</div>
      </header>

      <div className="fd-content">
        <div className="fd-card">
          <div className="fd-card-title">메뉴 목록</div>
          <div className="fd-card-desc">대메뉴 &gt; 중메뉴 &gt; 소메뉴 계층. restricted 메뉴는 권한 01(전체관리자)만 노출됩니다.</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="fd-table">
              <thead>
                <tr>
                  <th>순서</th><th>레벨</th><th>상위</th><th>ID</th><th>메뉴명</th><th>리프</th><th>URL</th><th>권한</th><th>제한</th><th></th>
                </tr>
              </thead>
              <tbody>
                {menus.map((m) => {
                  // 하위 메뉴는 들여쓰기 + └ (공백 4칸 × 단계)
                  const pad = m.menuLevel && m.menuLevel > 1 ? ' '.repeat((m.menuLevel - 1) * 4) + '└ ' : '';
                  return (
                    <tr key={m.menuId}>
                      <td className="fd-mono">{String(m.realOrder != null ? m.realOrder : m.sortOrder || 0)}</td>
                      <td><span className="badge on">{levelLabel(m.menuLevel)}</span></td>
                      <td className="fd-mono">{m.upMenuId || '-'}</td>
                      <td className="fd-mono">{m.menuId}</td>
                      <td>{pad}<strong>{m.menuNm}</strong></td>
                      <td>{m.isLeaf || '-'}</td>
                      <td className="fd-mono">{m.pageUrl || '-'}</td>
                      <td>
                        {(m.authCds || []).length
                          ? m.authCds.map((c) => <span key={c} className="badge on">{c}</span>)
                          : <span className="badge">폴더/없음</span>}
                      </td>
                      <td>{m.restrictedYn || 'N'}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="fd-btn" onClick={() => openEdit(m)}>수정</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!editing && <Notice type={msg.type}>{msg.text}</Notice>}
        </div>

        {editing && form && (
          <div className="fd-card edit-panel" ref={panelRef}>
            <div className="fd-card-title">메뉴 수정 · {editing.menuKey || ''}</div>
            <div className="fd-card-desc">{(editing.pageUrl || '폴더') + (editing.apiPrefix ? ' · API ' + editing.apiPrefix : '')}</div>
            <form onSubmit={onSubmit}>
              <div className="fd-field">
                <label>메뉴 명칭 <span className="req">*</span></label>
                <input type="text" required value={form.menuNm} onChange={(e) => setField('menuNm', e.target.value)} />
              </div>
              <div className="fd-field">
                <label>메뉴 레벨</label>
                <select value={form.menuLevel} onChange={(e) => setField('menuLevel', e.target.value)}>
                  <option value="1">1 — 대메뉴</option>
                  <option value="2">2 — 중메뉴</option>
                  <option value="3">3 — 소메뉴</option>
                </select>
              </div>
              <div className="fd-field">
                <label>상위 메뉴</label>
                <select value={form.upMenuId} onChange={(e) => setField('upMenuId', e.target.value)}>
                  <option value="">(없음 · 대메뉴)</option>
                  {menus.filter((m) => m.menuId !== editing.menuId).map((m) => (
                    <option key={m.menuId} value={m.menuId}>{m.menuId} · {m.menuNm}</option>
                  ))}
                </select>
                <div className="field-hint">대메뉴는 비움. 중/소는 상위 ID 지정</div>
              </div>
              <div className="fd-field">
                <label>리프(화면) 여부</label>
                <select value={form.isLeaf} onChange={(e) => setField('isLeaf', e.target.value)}>
                  <option value="Y">Y — 화면(링크)</option>
                  <option value="N">N — 폴더(펼침)</option>
                </select>
              </div>
              <div className="fd-field">
                <label>정렬 순서</label>
                <input type="number" min="0" step="1" value={form.sortOrder} onChange={(e) => setField('sortOrder', e.target.value)} />
              </div>
              <div className="fd-field">
                <label>아이콘 라벨</label>
                <input type="text" maxLength={8} value={form.icon} onChange={(e) => setField('icon', e.target.value)} />
              </div>
              <div className="fd-field">
                <label>허용 권한</label>
                <select
                  multiple
                  className="menus-auth-select"
                  value={form.authCds}
                  onChange={(e) => setField('authCds', Array.from(e.target.selectedOptions, (o) => o.value))}
                >
                  {auths.map((a) => <option key={a.authCd} value={a.authCd}>{a.authCd} · {a.authNm}</option>)}
                </select>
                <div className="field-hint">Ctrl(⌘)+클릭으로 복수 선택</div>
              </div>
              <div className="fd-field">
                <label>사용 여부</label>
                <select value={form.useYn} onChange={(e) => setField('useYn', e.target.value)}>
                  <option value="Y">Y — 사용</option>
                  <option value="N">N — 숨김</option>
                </select>
              </div>
              <div className="fd-field">
                <label>관리자 제한 (restricted)</label>
                <select value={form.restrictedYn} onChange={(e) => setField('restrictedYn', e.target.value)}>
                  <option value="N">N — 권한만으로 노출</option>
                  <option value="Y">Y — 01 전체관리자만</option>
                </select>
              </div>
              <div className="fd-field">
                <label>안내/메모</label>
                <input type="text" value={form.guideComment} onChange={(e) => setField('guideComment', e.target.value)} />
              </div>
              <div className="form-actions">
                <button type="submit" className="fd-btn fd-btn-primary">저장</button>
                <button type="button" className="fd-btn" onClick={() => setEditing(null)}>취소</button>
              </div>
              <Notice type={msg.type}>{msg.text}</Notice>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
