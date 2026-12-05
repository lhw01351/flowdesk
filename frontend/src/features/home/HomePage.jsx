import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import UserPicker from '@/components/UserPicker';
import useOwner, { withOwner } from '@/hooks/useOwner';
import HomePanel from './HomePanel';
import WeatherPanel from './WeatherPanel';
import RemindMiniPanel from './RemindMiniPanel';
import ChatPanel from './ChatPanel';
import InbodyTab from './InbodyTab';
import { fetchInbodySummary } from './homeApi';
import './HomePage.css';

/**
 * 홈 (기존 home.html)
 * - '홈' 탭: 날씨 · 리마인드 · 예비 영역 · 실시간 채팅 (접었다 펴는 패널)
 * - '인바디' 탭: 최신 점수 · 월별 차트 · 측정 캘린더 (권한 01 은 대상 사용자 선택)
 * 기존에 숨겨져 있던 채널A 라이브 패널은 화면에 안 보여서 옮기지 않았다.
 */
const PANELS = { weather: false, remind: false, slot: false, chat: false };

export default function HomePage() {
  const { me } = useAuth();
  const ownerState = useOwner('fd-home-inbody-owner', '/inbody/users');
  const { owner, ready } = ownerState;
  const [tab, setTab] = useState('news');
  const [open, setOpen] = useState(PANELS);
  const [inbody, setInbody] = useState([]);
  const panelsRef = useRef(null);
  const remRef = useRef(null);
  const wxRef = useRef(null);

  const summaryPath = withOwner('/inbody/summary', owner, me);

  useEffect(function () {
    if (!ready) return;
    fetchInbodySummary(summaryPath)
      .then((data) => setInbody((data && data.list) || []))
      .catch(() => setInbody([]));
  }, [ready, summaryPath]);

  /**
   * 날씨·리마인드가 둘 다 펼쳐져 있으면 높이를 큰 쪽에 맞춘다 (넓은 화면만, 기존 동작)
   * 높이를 재려면 먼저 맞춤을 풀고 → 실제 높이를 잰 뒤 → 다시 건다.
   */
  const syncEqualHeight = useCallback(function () {
    const panels = panelsRef.current;
    const rem = remRef.current;
    const wx = wxRef.current;
    if (!panels || !rem || !wx) return;
    panels.classList.remove('eq-remind-weather');
    panels.style.removeProperty('--eq-panel-h');
    if (window.matchMedia('(max-width: 900px)').matches) return;
    if (!rem.classList.contains('open') || !wx.classList.contains('open')) return;
    const h = Math.max(rem.getBoundingClientRect().height, wx.getBoundingClientRect().height);
    if (h > 0) {
      panels.style.setProperty('--eq-panel-h', Math.round(h) + 'px');
      panels.classList.add('eq-remind-weather');
    }
  }, []);

  useLayoutEffect(function () { syncEqualHeight(); }, [open, tab, syncEqualHeight]);
  useEffect(function () {
    window.addEventListener('resize', syncEqualHeight);
    return () => window.removeEventListener('resize', syncEqualHeight);
  }, [syncEqualHeight]);

  function toggle(key) {
    setOpen((o) => ({ ...o, [key]: !o[key] }));
  }

  const latest = inbody.length ? inbody[inbody.length - 1] : null;
  let sub = '날씨 · 리마인드 · 실시간 채팅';
  if (tab === 'inbody') {
    sub = latest
      ? '최신 ' + String(latest.measuredAt).substring(0, 10) + ' · BMI ' + (latest.bmi != null ? Number(latest.bmi).toFixed(1) : '-')
      : '인바디 지표와 측정 일정을 확인합니다';
  }

  return (
    <div className="home-page">
      <header className="fd-header">
        <div className="fd-header-label">HOME</div>
        <div className="fd-header-title">홈</div>
        <div className="fd-header-sub">{sub}</div>
      </header>

      <div className="fd-content">
        {tab === 'inbody' && <UserPicker ownerState={ownerState} />}

        <div className="fd-tabs">
          <button type="button" className={'fd-tab-btn' + (tab === 'news' ? ' active' : '')} onClick={() => setTab('news')}>홈</button>
          <button type="button" className={'fd-tab-btn' + (tab === 'inbody' ? ' active' : '')} onClick={() => setTab('inbody')}>인바디</button>
        </div>

        {/* 홈 탭은 숨기기만 해서(언마운트 X) 날씨·채팅 상태가 유지되게 한다 */}
        <div className={'fd-tab-pane' + (tab === 'news' ? ' active' : '')}>
          <div className="home-panels" ref={panelsRef}>
            <HomePanel id="panelWeather" panelRef={wxRef} badge={{ text: 'WX', cls: 'weather' }} title="날씨" open={open.weather} onToggle={() => toggle('weather')}>
              <WeatherPanel onChanged={syncEqualHeight} />
            </HomePanel>
            <HomePanel id="panelRemind" panelRef={remRef} badge={{ text: 'REM', cls: 'remind' }} title="리마인드" open={open.remind} onToggle={() => toggle('remind')}>
              <RemindMiniPanel onChanged={syncEqualHeight} />
            </HomePanel>
            <HomePanel id="panelSlot" badge={{ text: 'SLOT', cls: 'slot' }} title="예비 영역" open={open.slot} onToggle={() => toggle('slot')}>
              <div className="slot-placeholder">컨텐츠 준비 중</div>
            </HomePanel>
            <HomePanel id="panelChat" badge={{ text: 'CHAT', cls: 'chat' }} title="실시간 채팅" open={open.chat} onToggle={() => toggle('chat')}>
              <ChatPanel active={open.chat} />
            </HomePanel>
          </div>
        </div>

        {tab === 'inbody' && (
          <div className="fd-tab-pane active">
            <InbodyTab list={inbody} />
          </div>
        )}
      </div>
    </div>
  );
}
