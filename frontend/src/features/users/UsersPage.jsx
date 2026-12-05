import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/components/ConfirmDialog';
import Notice from '@/components/Notice';
import Pager from '@/components/Pager';
import { CONTEXT_PATH } from '@/config/env';
import { pageSlice } from '@/utils/paging';
import ProfileCropDialog from './ProfileCropDialog';
import { deleteUser, fetchAuths, fetchUsers, loginAs, saveUser, uploadAvatar } from './usersApi';
import './UsersPage.css';

/**
 * 회원 관리 (기존 users.html) — 권한 01
 * 왼쪽 폼으로 등록·수정, 오른쪽 표에서 수정/삭제/대리 로그인
 *
 * [React 개념] 제어 컴포넌트(controlled input)
 * - input 값을 form state 에 두고 value + onChange 로 연결한다.
 *   그래서 '수정' 버튼은 setForm(...) 한 번이면 폼이 채워지고, 초기화도 setForm(EMPTY) 한 번이다.
 */
const PAGE_SIZE = 15;
const EMPTY_FORM = { username: '', password: '', displayName: '', authCd: '02', note: '' };

/** 아바타 주소 (서버는 context path 없이 줄 수 있음) */
function avatarUrlOf(u) {
  if (!u || !u.avatarUrl) return '';
  const url = String(u.avatarUrl);
  if (url.indexOf('http') === 0 || (CONTEXT_PATH && url.indexOf(CONTEXT_PATH) === 0)) return url;
  return CONTEXT_PATH + url;
}

export default function UsersPage() {
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [auths, setAuths] = useState([]);
  const [users, setUsers] = useState([]);
  const [listPage, setListPage] = useState(1);
  const [editing, setEditing] = useState(null); // 수정 중인 회원 (null 이면 신규)
  const [form, setForm] = useState(EMPTY_FORM);
  const [msg, setMsg] = useState({ type: 'error', text: '' });
  const [cropOpen, setCropOpen] = useState(false);
  const [avatarStamp, setAvatarStamp] = useState(Date.now()); // 사진 캐시 무시용
  const listTopRef = useRef(null);

  const showErr = (text) => setMsg({ type: 'error', text });
  const showOk = (text) => setMsg({ type: 'ok', text });

  /** 회원 목록 다시 읽기. 읽은 목록을 돌려준다 */
  const load = useCallback(async function () {
    try {
      const list = await fetchUsers();
      const arr = Array.isArray(list) ? list : [];
      setUsers(arr);
      return arr;
    } catch (e) {
      showErr(e.message || '목록 조회 실패');
      return [];
    }
  }, []);

  useEffect(function () {
    fetchAuths().then((list) => setAuths(Array.isArray(list) ? list : [])).catch(() => setAuths([]));
    load();
  }, [load]);

  function setField(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  function resetForm() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setMsg({ type: 'error', text: '' });
  }

  function fillEdit(u) {
    setEditing(u);
    setForm({
      username: u.username || '',
      password: '',
      displayName: u.displayName || '',
      authCd: u.authCd || '02',
      note: u.note || ''
    });
    setMsg({ type: 'error', text: '' });
  }

  async function onSubmit(e) {
    e.preventDefault();
    const payload = {
      username: form.username.trim(),
      password: form.password,
      displayName: form.displayName.trim(),
      authCd: form.authCd,
      note: form.note.trim()
    };
    if (!payload.username) { showErr('아이디를 입력해주세요.'); return; }
    if (!editing && !payload.password) { showErr('비밀번호를 입력해주세요.'); return; }
    // 수정 시 비밀번호를 비우면 기존 유지 → 아예 보내지 않음
    if (editing && !payload.password) delete payload.password;
    try {
      await saveUser(editing ? editing.id : null, payload);
      resetForm();
      showOk(editing ? '저장되었습니다.' : '등록되었습니다.');
      load();
    } catch (err) {
      showErr(err.message || '저장에 실패했습니다.');
    }
  }

  async function onDelete(u) {
    const ok = await confirm({ title: '회원 삭제', message: '"' + u.username + '" 계정을 삭제할까요?', okText: '삭제', danger: true });
    if (!ok) return;
    try {
      await deleteUser(u.id);
      if (editing && editing.id === u.id) resetForm();
      showOk('삭제되었습니다.');
      load();
    } catch (err) {
      showErr(err.message || '삭제에 실패했습니다.');
    }
  }

  async function onLoginAs(u) {
    const ok = await confirm({
      title: '대리 로그인',
      message: '"' + u.username + '" 계정으로 로그인할까요?\n현재 세션이 해당 사용자로 전환됩니다.',
      okText: '로그인'
    });
    if (!ok) return;
    try {
      await loginAs(u.id);
      // 세션 사용자가 바뀌었으니 메뉴·이름을 다시 읽고 홈으로
      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      showErr(err.message || '로그인에 실패했습니다.');
    }
  }

  function openCrop() {
    if (!editing) { showErr('회원을 먼저 저장한 뒤 프로필 사진을 변경하세요.'); return; }
    setMsg({ type: 'error', text: '' });
    setCropOpen(true);
  }

  async function onCropped(blob) {
    setCropOpen(false);
    try {
      await uploadAvatar(editing.id, blob);
      showOk('프로필 사진이 저장되었습니다. 상단 유저 영역에 반영됩니다.');
      const list = await load();
      const found = list.find((x) => x.id === editing.id);
      if (found) setEditing(found);
      setAvatarStamp(Date.now());
      refresh(); // 본인 사진이면 상단 아바타도 갱신
    } catch (err) {
      showErr(err.message || '프로필 사진 업로드에 실패했습니다.');
    }
  }

  const slice = pageSlice(users, listPage, PAGE_SIZE);
  const avatarSrc = avatarUrlOf(editing);
  const initial = ((editing && (editing.displayName || editing.username)) || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <>
      <header className="fd-header">
        <div className="fd-header-label">USERS</div>
        <div className="fd-header-title">회원 관리</div>
        <div className="fd-header-sub">등록 {users.length}명 · 전체관리자(01)</div>
      </header>

      <div className="fd-content">
        <div className="users-layout">
          <div className="fd-card">
            <div className="fd-card-title">{editing ? '회원 수정' : '회원 등록'}</div>
            <div className="fd-card-desc">권한코드 부여 (01 전체관리자 / 02 일반사용자)</div>
            <form onSubmit={onSubmit}>
              <div className="fd-field">
                <label>아이디 <span className="req">*</span></label>
                <input type="text" autoComplete="off" required value={form.username} onChange={(e) => setField('username', e.target.value)} />
              </div>
              <div className="fd-field">
                <label>비밀번호 {!editing && <span className="req">*</span>}</label>
                <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setField('password', e.target.value)} />
                <div className="form-hint">{editing ? '비워 두면 기존 비밀번호 유지' : '신규 등록 시 필수'}</div>
              </div>
              <div className="fd-field">
                <label>표시 이름</label>
                <input type="text" autoComplete="off" value={form.displayName} onChange={(e) => setField('displayName', e.target.value)} />
              </div>
              <div className="fd-field">
                <label>권한 <span className="req">*</span></label>
                <select value={form.authCd} onChange={(e) => setField('authCd', e.target.value)}>
                  {auths.map((a) => <option key={a.authCd} value={a.authCd}>{a.authCd} · {a.authNm}</option>)}
                </select>
              </div>
              <div className="fd-field">
                <label>메모</label>
                <input type="text" autoComplete="off" value={form.note} onChange={(e) => setField('note', e.target.value)} />
              </div>
              {editing && (
                <div className="fd-field">
                  <label>프로필 사진</label>
                  <div className="avatar-edit">
                    <button type="button" className="avatar-hit" title="프로필 사진 변경" onClick={openCrop}>
                      {avatarSrc
                        ? <img className="avatar-preview" alt="프로필" src={avatarSrc + (avatarSrc.indexOf('?') >= 0 ? '&' : '?') + 't=' + avatarStamp} />
                        : <span className="avatar-letter">{initial}</span>}
                    </button>
                    <div>
                      <button type="button" className="fd-btn fd-btn-primary" onClick={openCrop}>프로필 사진 변경</button>
                      <div className="form-hint">원형 영역에 맞춰 자르기 · 드래그·확대축소 후 확인</div>
                    </div>
                  </div>
                </div>
              )}
              <div className="form-actions">
                <button type="submit" className="fd-btn fd-btn-primary">{editing ? '저장' : '등록'}</button>
                <button type="button" className="fd-btn" onClick={resetForm}>초기화</button>
              </div>
              <Notice type={msg.type}>{msg.text}</Notice>
            </form>
          </div>

          <div className="fd-card" ref={listTopRef}>
            <div className="fd-card-title">등록된 회원</div>
            <div className="fd-card-desc">{users.length}명</div>
            <div style={{ overflowX: 'auto' }}>
              <table className="fd-table">
                <thead>
                  <tr><th>아이디</th><th>이름</th><th>권한</th><th>등록일</th><th>메모</th><th></th></tr>
                </thead>
                <tbody>
                  {!users.length && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: '#9B9DB0', padding: 32 }}>등록된 회원이 없습니다.</td></tr>
                  )}
                  {slice.items.map((u) => {
                    const cd = u.authCd || '';
                    return (
                      <tr key={u.id}>
                        <td><strong>{u.username}</strong></td>
                        <td>{u.displayName || '-'}</td>
                        <td><span className={'role-tag ' + (cd === '01' ? 'a01' : 'a02')}>{(cd ? cd + ' ' : '') + (u.authNm || u.role || '-')}</span></td>
                        <td className="fd-mono">{u.createdAt || '-'}</td>
                        <td>{u.note || '-'}</td>
                        <td>
                          <div className="row-actions">
                            <button type="button" className="fd-btn fd-btn-primary" onClick={() => onLoginAs(u)}>로그인</button>
                            <button type="button" className="fd-btn" onClick={() => fillEdit(u)}>수정</button>
                            <button type="button" className="fd-btn" onClick={() => onDelete(u)}>삭제</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              page={slice.page}
              pages={slice.pages}
              total={slice.total}
              size={PAGE_SIZE}
              onGo={(p) => {
                setListPage(p);
                if (listTopRef.current) listTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </div>
        </div>
      </div>

      <ProfileCropDialog open={cropOpen} onConfirm={onCropped} onClose={() => setCropOpen(false)} />
    </>
  );
}
