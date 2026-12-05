import { useEffect, useState } from 'react';

/**
 * 기간 선택 툴바 (기존 renderPeriodBar)
 * @param period usePeriod() 반환값
 */
const MODES = [
  ['15', '최근 15일'],
  ['30', '최근 30일'],
  ['all', '전체'],
  ['custom', '직접 입력']
];

export default function PeriodBar({ period }) {
  // 직접 입력 칸은 '적용'을 누르기 전까지 화면 안에서만 들고 있는다
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);

  // 바깥에서 기간이 바뀌면 입력칸도 맞춘다
  useEffect(function () {
    setFrom(period.from);
    setTo(period.to);
  }, [period.from, period.to]);

  return (
    <div className="fd-toolbar">
      <span className="fd-control-label">기간</span>
      {MODES.map(([m, label]) => (
        <button
          key={m}
          type="button"
          className={'fd-period-btn' + (period.mode === m ? ' active' : '')}
          onClick={() => period.changeMode(m)}
        >
          {label}
        </button>
      ))}
      {period.mode === 'custom' && (
        <div className="fd-custom-range">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>~</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <button type="button" className="fd-period-btn" onClick={() => period.applyCustom(from, to)}>적용</button>
        </div>
      )}
    </div>
  );
}
