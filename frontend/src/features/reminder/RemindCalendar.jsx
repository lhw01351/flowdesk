/**
 * 월 달력 (기존 remind.html 의 renderCalendar)
 * - 일정이 있는 날은 점(.dot) 표시, 클릭하면 onSelect(날짜)
 * @param year, month  보여줄 연·월 (month: 0~11)
 * @param byDate       { 'YYYY-MM-DD': [일정...] }
 */
const DOWS = ['일', '월', '화', '수', '목', '금', '토'];

export default function RemindCalendar({ year, month, byDate, selectedDate, onSelect, onShift }) {
  const cells = buildCells(year, month, byDate);

  return (
    <>
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => onShift(-1)}>‹</button>
        <strong>{year}년 {month + 1}월</strong>
        <button type="button" className="cal-nav" onClick={() => onShift(1)}>›</button>
      </div>
      <div className="cal-grid">
        {DOWS.map((d) => <div key={d} className="cal-dow">{d}</div>)}
      </div>
      <div className="cal-grid">
        {cells.map((c) => {
          const cls = 'cal-day' + (c.other ? ' other' : '') + (c.has ? ' has' : '') +
            (c.date && c.date === selectedDate ? ' selected' : '');
          return (
            <button
              key={c.key}
              type="button"
              className={cls}
              disabled={!c.date}
              onClick={() => onSelect(c.date)}
            >
              {c.day}
              {c.has && <span className="dot"></span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** 달력 칸 계산: 앞쪽 지난달 + 이번 달 + 뒤쪽 다음달로 7의 배수 맞춤 */
function buildCells(year, month, byDate) {
  const startDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) {
    cells.push({ key: 'p' + i, day: prevDays - startDow + i + 1, other: true, date: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    cells.push({ key: date, day: d, other: false, date, has: !!(byDate[date] && byDate[date].length) });
  }
  let n = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ key: 'n' + n, day: n, other: true, date: null });
    n++;
  }
  return cells;
}
