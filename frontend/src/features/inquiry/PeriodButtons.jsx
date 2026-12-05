import { PERIODS } from './inquiryCalc';

/**
 * 기간 버튼 줄 + 직접 입력 날짜 (대시보드 · 전체 목록 공용)
 * @param value    { period, start, end }
 * @param onPeriod (period) => void
 * @param onRange  (start, end) => void   직접 입력 날짜 변경
 */
export default function PeriodButtons({ value, onPeriod, onRange }) {
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
      {PERIODS.map((p) => (
        <button key={p.value} type="button" className={'control-btn' + (value.period === p.value ? ' active' : '')} onClick={() => onPeriod(p.value)}>
          {p.label}
        </button>
      ))}
      {value.period === 'custom' && (
        <div className="custom-range" style={{ marginLeft: 6 }}>
          <input type="date" value={value.start} onChange={(e) => onRange(e.target.value, value.end)} />
          <span>~</span>
          <input type="date" value={value.end} onChange={(e) => onRange(value.start, e.target.value)} />
        </div>
      )}
    </div>
  );
}
