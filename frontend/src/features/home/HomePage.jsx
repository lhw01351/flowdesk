import { useAuth } from '@/features/auth/AuthContext';
import { legacyUrl } from '@/config/env';
import './HomePage.css';

/**
 * 홈 (React 전환 1차: 자리만 잡아 둠)
 * - 리마인드 캘린더·날씨·인바디 요약·채팅은 계획 9단계에서 옮긴다.
 * - 그 전까지는 기존 home.html 로 이동하는 링크를 둔다.
 */
export default function HomePage() {
  const { me } = useAuth();
  const name = me.displayName || me.username;

  return (
    <>
      <header className="fd-header">
        <div className="fd-header-label">HOME</div>
        <div className="fd-header-title">안녕하세요, {name}</div>
        <div className="fd-header-sub">React 로 옮기는 중인 화면입니다</div>
      </header>
      <div className="fd-content">
        <div className="fd-card">
          <div className="fd-card-title">내 정보</div>
          <div className="fd-card-desc">/api/auth/me 응답을 그대로 보여줍니다</div>
          <ul className="home-info">
            <li>아이디: {me.username}</li>
            <li>권한: {me.authCd}</li>
            <li>사용 가능한 메뉴: {(me.menuList || []).map((m) => m.name).join(', ') || '-'}</li>
          </ul>
          <a href={legacyUrl('home.html')} className="fd-btn fd-btn-primary">기존 홈 화면으로</a>
        </div>
      </div>
    </>
  );
}
