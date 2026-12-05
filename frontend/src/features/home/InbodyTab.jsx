import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ChartCanvas from '@/components/ChartCanvas';
import { DOWS, monthCells, shiftYm } from './calendar';

/**
 * 홈 '인바디' 탭: 최신 점수 · 월별 차트 2개 · 측정 캘린더(날짜 클릭 → 요약 팝업)
 * @param list 측정 기록 (오래된 → 최신 순)
 */
function fmt(n, d) {
  if (n == null || n === '') return '-';
  return Number(n).toFixed(d == null ? 1 : d);
}

/** 화면 폭이 좁으면 범례·눈금을 작게 (기존과 같은 기준) */
function chartStyle() {
  const narrow = window.matchMedia('(max-width: 560px)').matches;
  return {
    narrow,
    legend: { position: 'bottom', labels: { boxWidth: narrow ? 10 : 14, padding: narrow ? 8 : 14, font: { size: narrow ? 10 : 12 } } },
    tick: { font: { size: narrow ? 9 : 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: narrow ? 5 : 8 }
  };
}

function massChart(list) {
  const { narrow, legend, tick } = chartStyle();
  const pr = narrow ? 2 : 3;
  return {
    type: 'line',
    data: {
      labels: list.map((r) => String(r.measuredAt).substring(5, 10)),
      datasets: [
        { label: '체중', data: list.map((r) => r.weightKg), borderColor: '#5C5FCE', tension: 0.35, fill: false, pointRadius: pr },
        { label: '골격근', data: list.map((r) => r.skeletalMuscleKg), borderColor: '#7DD3C0', tension: 0.35, fill: false, pointRadius: pr },
        { label: '체지방', data: list.map((r) => r.bodyFatMassKg), borderColor: '#F47B7B', tension: 0.35, fill: false, pointRadius: pr }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: { top: 4, bottom: 0 } },
      plugins: { legend },
      scales: { y: { ticks: tick, grid: { color: '#F0F2F8' } }, x: { ticks: tick, grid: { display: false } } }
    }
  };
}

function scoreChart(list) {
  const { narrow, legend, tick } = chartStyle();
  const pr = narrow ? 2 : 3;
  return {
    type: 'line',
    data: {
      labels: list.map((r) => String(r.measuredAt).substring(5, 10)),
      datasets: [
        { label: 'BMI', data: list.map((r) => r.bmi), borderColor: '#9B8FE0', tension: 0.35, yAxisID: 'y', pointRadius: pr },
        { label: '체지방률%', data: list.map((r) => r.percentBodyFat), borderColor: '#F5A8C8', tension: 0.35, yAxisID: 'y', pointRadius: pr },
        { label: '발달점수', data: list.map((r) => r.fitnessScore), borderColor: '#F5C45E', tension: 0.35, yAxisID: 'y1', pointRadius: pr }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: { top: 4, bottom: 0 } },
      plugins: { legend },
      scales: {
        y: { position: 'left', ticks: tick, grid: { color: '#F0F2F8' } },
        y1: { position: 'right', ticks: tick, grid: { display: false } },
        x: { ticks: tick, grid: { display: false } }
      }
    }
  };
}

export default function InbodyTab({ list }) {
  const latest = list.length ? list[list.length - 1] : null;
  const [ym, setYm] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() }));
  const [selected, setSelected] = useState('');
  const [popup, setPopup] = useState(null);

  // 데이터가 바뀌면 최신 측정 달로 이동
  useEffect(function () {
    const last = list.length ? list[list.length - 1] : null;
    const p = last ? String(last.measuredAt).substring(0, 10).split('-') : null;
    if (p && p.length >= 3) setYm({ year: +p[0], month: +p[1] - 1 });
    else setYm({ year: new Date().getFullYear(), month: new Date().getMonth() });
    setSelected('');
  }, [list]);

  // 날짜별 그날 마지막 기록
  const byDate = useMemo(function () {
    const map = {};
    list.forEach((r) => {
      const key = String(r.measuredAt || '').substring(0, 10);
      if (key && (!map[key] || String(r.measuredAt) >= String(map[key].measuredAt))) map[key] = r;
    });
    return map;
  }, [list]);

  const monthList = useMemo(function () {
    const prefix = ym.year + '-' + String(ym.month + 1).padStart(2, '0');
    return list.filter((r) => String(r.measuredAt || '').substring(0, 7) === prefix);
  }, [list, ym]);

  const massCfg = useMemo(() => (monthList.length ? massChart(monthList) : null), [monthList]);
  const scoreCfg = useMemo(() => (monthList.length ? scoreChart(monthList) : null), [monthList]);

  // 팝업 ESC 닫기
  useEffect(function () {
    if (!popup) return undefined;
    function onKey(e) { if (e.key === 'Escape') setPopup(null); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [popup]);

  const cells = monthCells(ym.year, ym.month);
  const measured = cells.filter((c) => c.date && byDate[c.date]).length;
  const desc = ym.year + '년 ' + (ym.month + 1) + '월 · ' + monthList.length + '건';

  function move(delta) {
    setYm((s) => shiftYm(s.year, s.month, delta));
    setSelected('');
  }

  const scores = latest ? [
    ['BMI', fmt(latest.bmi), '', true],
    ['신체발달점수', latest.fitnessScore != null ? latest.fitnessScore : '-', '점', false],
    ['체중', fmt(latest.weightKg), 'kg', false],
    ['체지방률', fmt(latest.percentBodyFat), '%', false]
  ] : [];

  const chip = (t) => <span className="fd-chip">{t}</span>;
  const unit = (u) => <span style={{ fontSize: 12, fontWeight: 600, color: '#888' }}> {u}</span>;

  return (
    <>
      <div className="score-row">
        {!latest && <div className="fd-empty" style={{ gridColumn: '1/-1' }}>인바디 기록이 없습니다.</div>}
        {scores.map(([label, value, u, isBmi]) => (
          <div key={label} className={'score-card' + (isBmi ? ' bmi' : '')}>
            <div className="lbl">{label}</div>
            <div className="val">{value}{u && <span>{u}</span>}</div>
          </div>
        ))}
      </div>
      <div className="home-layout">
        <div className="charts-stack">
          <div className="fd-card">
            <div className="fd-card-title">체중 · 골격근 · 체지방</div>
            <div className="fd-card-desc">{desc}</div>
            <div className="fd-chart-wrap">{massCfg ? <ChartCanvas config={massCfg} /> : <div className="fd-chart-empty">이달 측정 데이터 없음</div>}</div>
          </div>
          <div className="fd-card">
            <div className="fd-card-title">BMI · 체지방률 · 발달점수</div>
            <div className="fd-card-desc">{desc}</div>
            <div className="fd-chart-wrap">{scoreCfg ? <ChartCanvas config={scoreCfg} /> : <div className="fd-chart-empty">이달 측정 데이터 없음</div>}</div>
          </div>
        </div>
        <div className="fd-card">
          <div className="fd-card-title">측정 캘린더</div>
          <div className="fd-card-desc">측정일이 표시된 날짜를 클릭하면 요약을 봅니다</div>
          <div className="cal-head">
            <button type="button" className="cal-nav" onClick={() => move(-1)}>‹</button>
            <strong>{ym.year}년 {ym.month + 1}월</strong>
            <button type="button" className="cal-nav" onClick={() => move(1)}>›</button>
          </div>
          <div className="cal-grid">{DOWS.map((d) => <div key={d} className="cal-dow">{d}</div>)}</div>
          <div className="cal-grid">
            {cells.map((c) => {
              const has = !!(c.date && byDate[c.date]);
              return (
                <button
                  key={c.key}
                  type="button"
                  className={'cal-day' + (c.other ? ' other' : '') + (has ? ' has' : '') + (c.date && c.date === selected ? ' selected' : '')}
                  disabled={!has}
                  onClick={() => { setSelected(c.date); setPopup(byDate[c.date]); }}
                >
                  {c.day}{has && <span className="dot"></span>}
                </button>
              );
            })}
          </div>
          <div className="cal-legend">{ym.year}년 {ym.month + 1}월 측정 {measured}일 · 날짜 클릭 시 요약</div>
          <Link className="fd-link-btn" to="/inbody" style={{ marginTop: 14, display: 'inline-block' }}>인바디 케어에서 관리 →</Link>
        </div>
      </div>

      <div className={'fd-modal-backdrop' + (popup ? ' show' : '')} role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setPopup(null); }}>
        {popup && (
          <div className="fd-modal">
            <div className="fd-modal-head">
              <div>
                <h3>인바디 요약</h3>
                <p>{String(popup.measuredAt).substring(0, 10)} 측정{popup.createUser ? ' · ' + popup.createUser : ''}</p>
              </div>
              <button type="button" className="fd-modal-close" aria-label="닫기" onClick={() => setPopup(null)}>×</button>
            </div>
            <div className="fd-modal-body">
              <div className="popup-scores">
                <div className="popup-score bmi"><div className="lbl">BMI</div><div className="val">{fmt(popup.bmi)}</div></div>
                <div className="popup-score"><div className="lbl">신체발달점수</div><div className="val">{popup.fitnessScore != null ? popup.fitnessScore : '-'}</div></div>
                <div className="popup-score"><div className="lbl">체중</div><div className="val">{fmt(popup.weightKg)}{unit('kg')}</div></div>
                <div className="popup-score"><div className="lbl">체지방률</div><div className="val">{fmt(popup.percentBodyFat)}{unit('%')}</div></div>
              </div>
              <div className="meta-row">
                {chip('골격근 ' + fmt(popup.skeletalMuscleKg) + ' kg')}
                {chip('체지방 ' + fmt(popup.bodyFatMassKg) + ' kg')}
                {chip('내장지방 Lv.' + (popup.visceralFatLevel != null ? popup.visceralFatLevel : '-'))}
                {chip('기초대사 ' + (popup.bmrKcal != null ? popup.bmrKcal + ' kcal' : '-'))}
                {chip('복부지방률 ' + fmt(popup.waistHipRatio, 2))}
                {chip('지방조절 ' + (popup.fatControlKg != null ? popup.fatControlKg + ' kg' : '-'))}
                {chip('근육조절 ' + (popup.muscleControlKg != null ? popup.muscleControlKg + ' kg' : '-'))}
              </div>
              {popup.note && <p style={{ margin: '14px 0 0', fontSize: 13, color: 'var(--text-sec)' }}>{popup.note}</p>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
