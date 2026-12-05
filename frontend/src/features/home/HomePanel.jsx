/**
 * 접었다 펴는 홈 패널 (기존 .home-panel)
 * @param id     패널 DOM id (기존 CSS 의 #panelWeather 등을 그대로 쓰기 위해)
 * @param badge  왼쪽 작은 배지 { text, cls }
 * @param title  제목
 * @param open   펼침 여부
 * @param onToggle () => void
 */
export default function HomePanel({ id, badge, title, open, onToggle, panelRef, children }) {
  return (
    <div className={'home-panel' + (open ? ' open' : '')} id={id} ref={panelRef}>
      <button type="button" className="home-panel-toggle" aria-expanded={open ? 'true' : 'false'} onClick={onToggle}>
        <span className="ttl"><span className={'badge' + (badge.cls ? ' ' + badge.cls : '')}>{badge.text}</span>{title}</span>
        <span className="chev">▼</span>
      </button>
      <div className="home-panel-body">{children}</div>
    </div>
  );
}
