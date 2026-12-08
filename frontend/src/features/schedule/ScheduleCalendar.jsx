import { DOWS, monthCells } from '@/features/home/calendar';

/**
 * 일정 월 달력
 * - 날짜 칸마다 일정 제목을 최대 2개까지 보여주고, 나머지는 "+n" 으로 줄인다
 * - 날짜 칸을 누르면 onSelect(날짜)
 * @param year, month  보여줄 연·월 (month: 0~11)
 * @param byDate       { 'YYYY-MM-DD': [일정...] }
 */
const MAX_TITLES = 2;

export default function ScheduleCalendar({ year, month, byDate, selectedDate, today, onSelect, onShift }) {
  const cells = monthCells(year, month);

  return (
    <>
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => onShift(-1)}>‹</button>
        <strong>{year}년 {month + 1}월</strong>
        <button type="button" className="cal-nav" onClick={() => onShift(1)}>›</button>
      </div>
      <div className="sch-grid">
        {DOWS.map((d) => <div key={d} className="sch-dow">{d}</div>)}
        {cells.map((c, i) => {
          const items = (c.date && byDate[c.date]) || [];
          const cls = 'sch-day' + (c.other ? ' other' : '') +
            (i % 7 === 0 ? ' sun' : '') + (i % 7 === 6 ? ' sat' : '') +
            (c.date && c.date === today ? ' today' : '') +
            (c.date && c.date === selectedDate ? ' selected' : '');
          return (
            <button key={c.key} type="button" className={cls} disabled={!c.date} onClick={() => onSelect(c.date)}>
              <span className="num">{c.day}</span>
              {items.slice(0, MAX_TITLES).map((s) => (
                <span key={s.id} className={'sch-chip' + (s.source === 'NAVER' ? ' naver' : '')} title={s.title}>
                  {s.title}
                </span>
              ))}
              {items.length > MAX_TITLES && <span className="sch-more">+{items.length - MAX_TITLES}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
