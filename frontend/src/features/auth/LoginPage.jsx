import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { getGeo } from './geo';
import './LoginPage.css';

/**
 * 로그인 화면 (기존 login.html 을 React 로 옮김)
 *
 * [React 개념] 제어 컴포넌트(controlled input)
 * - input 값을 DOM 에서 꺼내지(getElementById) 않고 state(username, password)에 들고 있는다.
 * - value={state} + onChange={setState} 로 연결하면 화면과 state 가 항상 같다.
 */
export default function LoginPage() {
  const { me, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 로그인 후 돌아갈 주소 (RequireAuth 가 넘겨준 값, 없으면 홈)
  const from = (location.state && location.state.from) || '/';

  // 이미 로그인 상태로 들어오면 바로 이동
  if (me) {
    return <Navigate to={from} replace />;
  }

  /** 로그인 공통 처리 (일반 · 게스트 버튼이 같이 사용) */
  async function doLogin(id, pw) {
    setError('');
    if (!id || !pw) {
      setError('아이디와 비밀번호를 입력해주세요.');
      return;
    }
    setBusy(true);
    try {
      // 접속 기록용 위치 정보 (실패해도 로그인은 진행)
      const geo = await getGeo();
      await login({ username: id, password: pw, ...geo });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || '로그인 실패');
      setBusy(false);
    }
  }

  function handleSubmit(e) {
    // form 기본 동작(페이지 새로고침) 막기
    e.preventDefault();
    doLogin(username.trim(), password);
  }

  function handleGuest() {
    setUsername('guest');
    setPassword('guest');
    doLogin('guest', 'guest');
  }

  return (
    <div className="login-page">
      <header className="fd-header">
        <div className="fd-header-inner">
          <div className="fd-header-label">MY WORKSPACE</div>
          <div className="fd-header-title">FlowDesk</div>
          <div className="fd-header-sub">업무와 루틴을 한곳에서</div>
        </div>
      </header>

      <div className="login-wrap">
        <div className="login-card">
          <div className="login-title">로그인</div>
          <div className="login-desc">아이디와 비밀번호를 입력해주세요. (접속 시 기기·위치 정보가 기록됩니다)</div>
          <form onSubmit={handleSubmit}>
            <div className="login-field fd-field">
              <label htmlFor="username">아이디 <span className="req">*</span></label>
              <input
                type="text"
                id="username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="login-field fd-field">
              <label htmlFor="password">비밀번호 <span className="req">*</span></label>
              <input
                type="password"
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="fd-btn fd-btn-primary btn-full" disabled={busy}>
              {busy ? '접속 정보 확인 중…' : '로그인'}
            </button>
            <button type="button" className="fd-btn btn-guest" disabled={busy} onClick={handleGuest}>
              {busy ? '접속 중…' : '게스트로 둘러보기'}
            </button>
            <div className="guest-hint">채용·포폴 열람용</div>
            {/* 에러가 있을 때만 그린다 (조건부 렌더링) */}
            {error && <div className="login-err">{error}</div>}
          </form>
        </div>
      </div>
      <div className="login-footer">FlowDesk</div>
    </div>
  );
}
