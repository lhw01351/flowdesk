import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMonth } from '@/features/reminder/reminderApi';
import { DOWS, monthCells, shiftYm, todayYmd } from './calendar';

/**
 * 리마인드 미니 캘린더: 일정 있는 날 점 표시, 날짜 클릭 시 그날 목록
 * @param onChanged 내용 높이가 바뀌었을 때 (날씨 패널과 높이 맞추기)
 */
export default function RemindMiniPanel({ onChanged }) {
  const today = todayYmd();
  const [ym, setYm] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() }));
  const [selected, setSelected] = useState(today);
  const [byDate, setByDate] = useState({});

  // 달이 바뀌면 그 달 일정 읽기
  useEffect(function () {
    let cancelled = false;
    fetchMonth(ym.year, ym.month + 1)
      .then(function (data) {
        if (cancelled) return;
        const map = {};
        ((data && data.list) || []).forEach((r) => {
          const key = String(r.remindDate || '').substring(0, 10);
          if (!key) return;
          (map[key] = map[key] || []).push(r);
        });
        setByDate(map);
      })
      .catch(() => { if (!cancelled) setByDate({}); });
    return function () { cancelled = true; };
  }, [ym]);

  useEffect(function () { if (onChanged) onChanged(); }, [byDate, selected, onChanged]);

  function move(delta) {
    setYm((s) => shiftYm(s.year, s.month, delta));
    setSelected('');
  }

  const list = selected ? byDate[selected] || [] : [];

  return (
    <>
      <div className="rem-today-label">오늘 {today}</div>
      <div className="rem-cal-block">
        <div className="mini-cal-head">
          <button type="button" className="mini-cal-nav" onClick={() => move(-1)}>‹</button>
          <strong>{ym.year}년 {ym.month + 1}월</strong>
          <button type="button" className="mini-cal-nav" onClick={() => move(1)}>›</button>
        </div>
        <div className="mini-cal-grid">
          {DOWS.map((d) => <div key={d} className="mini-cal-dow">{d}</div>)}
        </div>
        <div className="mini-cal-grid">
          {monthCells(ym.year, ym.month).map((c) => {
            const has = !!(c.date && byDate[c.date] && byDate[c.date].length);
            const cls = 'mini-cal-day' + (c.other ? ' other' : ' cur') + (has ? ' has' : '') +
              (c.date && c.date === today ? ' today' : '') + (c.date && c.date === selected ? ' selected' : '');
            return (
              <button key={c.key} type="button" className={cls} disabled={!c.date} onClick={() => setSelected(c.date)}>
                {c.day}{has && <span className="dot"></span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="rem-day-list">
        {!selected && <div className="fd-empty" style={{ padding: 12 }}>날짜를 선택하세요</div>}
        {selected && !list.length && <div className="fd-empty" style={{ padding: 12 }}>{selected} 일정 없음</div>}
        {list.map((r) => (
          <div key={r.id} className={'rem-day-item' + (r.doneYn === 'Y' ? ' done' : '')}>
            <div className="t">{r.title}</div>
            {r.content && <div style={{ marginTop: 2, color: 'var(--text-ter)' }}>{r.content}</div>}
          </div>
        ))}
      </div>
      <Link className="fd-link-btn" to="/remind">리마인드 관리 →</Link>
    </>
  );
}
