import { useMemo } from 'react';
import { useToast } from '@/components/Toast';
import ChartCanvas from '@/components/ChartCanvas';
import PeriodButtons from './PeriodButtons';
import {
  CUSTOM_RANGE_KEY_DASH, PALETTE, SHORT_PERIODS, bizHoursBetween, buildWeeklyReportText, ensureCustomRange,
  filterByPeriod, getMonthsForPeriod, pct, periodLabel, slaSummary
} from './inquiryCalc';
import { ahtChart, categoryChart, channelChart, moduleChart, okrCount, okrTrendChart, slaTrendChart } from './inquiryCharts';
import SlaCard from './SlaCard';
import { saveJson } from '@/utils/storage';

/**
 * 대시보드 탭: KPI · 목표시간 · 유형/모듈/채널 차트 · AHT · 고객사 Top 8 · OKR
 * - 탭을 옮겨도 선택(구분·기간·분포/추이)이 유지되도록 state 는 부모(InquiryPage)가 갖고 있다.
 *
 * [React 개념] useMemo
 * - 차트 설정(config)은 객체라 렌더마다 새로 만들면 ChartCanvas 가 매번 차트를 다시 그린다.
 *   useMemo 로 '데이터나 선택이 바뀔 때만' 새로 계산하게 한다.
 * @param data    전체 문의
 * @param dash    { direction, period, start, end, views, slaFilter, slaShowAll }
 * @param setDash state 변경 함수
 * @param onEdit  목표 초과 목록의 수정 (item) => void
 */
const DIRS = ['전체', '인바운드', '아웃바운드'];

/** 분포/추이 토글 버튼 */
function ViewToggle({ view, onChange, labels = ['분포', '추이'] }) {
  return (
    <div className="view-toggle">
      <button type="button" className={'view-toggle-btn' + (view === 'distribution' ? ' active' : '')} onClick={() => onChange('distribution')}>{labels[0]}</button>
      <button type="button" className={'view-toggle-btn' + (view === 'trend' ? ' active' : '')} onClick={() => onChange('trend')}>{labels[1]}</button>
    </div>
  );
}

/** 차트 칸: config 가 없으면 '데이터 없음' */
function ChartBox({ config, height, compact, empty }) {
  if (!config) return <div className="chart-empty">{empty || '해당 기간 데이터 없음'}</div>;
  return (
    <div className={'chart-wrap' + (compact ? ' compact' : '')} style={height ? { height } : undefined}>
      <ChartCanvas config={config} />
    </div>
  );
}

export default function InquiryDashboard({ data, dash, setDash, onEdit }) {
  const toast = useToast();
  const views = dash.views;

  // 구분 → 기간 순서로 거른 데이터와 추이용 월 목록
  const { dirFiltered, filtered, months } = useMemo(function () {
    const dirF = dash.direction === '전체' ? data : data.filter((d) => (d.direction || '인바운드') === dash.direction);
    return { dirFiltered: dirF, filtered: filterByPeriod(dirF, dash), months: getMonthsForPeriod(dash, data) };
  }, [data, dash]);

  const catCfg = useMemo(() => categoryChart(views.category, dirFiltered, filtered, months), [views.category, dirFiltered, filtered, months]);
  const modCfg = useMemo(() => moduleChart(views.module, dirFiltered, filtered, months), [views.module, dirFiltered, filtered, months]);
  const chCfg = useMemo(() => channelChart(views.channel, dirFiltered, filtered, months), [views.channel, dirFiltered, filtered, months]);
  const ahtCfg = useMemo(() => ahtChart(dirFiltered, months), [dirFiltered, months]);
  const slaTrendCfg = useMemo(() => (views.sla === 'trend' ? slaTrendChart(dirFiltered, months) : null), [views.sla, dirFiltered, months]);
  const okrTrendCfg = useMemo(() => (views.okr === 'trend' ? okrTrendChart(dirFiltered, months) : null), [views.okr, dirFiltered, months]);

  function setPeriod(p) {
    setDash((s) => {
      const next = { ...s, period: p };
      // 직접 입력: 이전 입력 기억, 없으면 오늘 기준 일주일
      if (p === 'custom') Object.assign(next, ensureCustomRange(CUSTOM_RANGE_KEY_DASH, s.start, s.end));
      // 단기 기간이면 '추이'로 보던 카드는 '분포'로 되돌림
      if (SHORT_PERIODS.includes(p)) {
        next.views = {};
        Object.keys(s.views).forEach((k) => { next.views[k] = 'distribution'; });
      }
      return next;
    });
  }

  function setRange(start, end) {
    saveJson(CUSTOM_RANGE_KEY_DASH, { start, end });
    setDash((s) => ({ ...s, start, end }));
  }

  function setView(key, view) {
    // 단기 기간에서 '추이'를 고르면 6개월로 자동 확장
    if (view === 'trend' && SHORT_PERIODS.includes(dash.period)) {
      toast('월별 추이는 6개월 기간으로 자동 전환됩니다');
      setDash((s) => ({ ...s, period: '6m', views: { ...s.views, [key]: view } }));
      return;
    }
    setDash((s) => ({ ...s, views: { ...s.views, [key]: view } }));
  }

  async function copyWeeklyReport() {
    const text = buildWeeklyReportText(filtered);
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // clipboard API 사용 불가 환경(http 등) 대비
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(`주간보고 문구 복사 완료 (${periodLabel(dash)} · ${dash.direction})`);
  }

  // ── KPI
  const done = filtered.filter((d) => d.status === '완료');
  const pending = filtered.filter((d) => d.status === '확인 중').length;
  const ahtItems = done.filter((d) => d.inboundAt && d.resolvedAt);
  const ahtAvg = ahtItems.length ? (ahtItems.reduce((s, d) => s + bizHoursBetween(d.inboundAt, d.resolvedAt), 0) / ahtItems.length).toFixed(1) : '-';
  const sla = slaSummary(filtered);
  const slaRate = sla.rate === null ? '-' : sla.rate.toFixed(1);

  // ── 고객사 Top 8
  const custCounts = {};
  filtered.forEach((d) => { custCounts[d.customer] = (custCounts[d.customer] || 0) + 1; });
  const custTop = Object.entries(custCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);

  // ── OKR (기간)
  const okr = okrCount(filtered);
  const okrTotal = okr.within + okr.over;
  const okrRate = okrTotal > 0 ? okr.within / okrTotal * 100 : null;
  const okrColor = okrRate === null ? 'var(--text-ter)' : okrRate >= 95 ? 'var(--success)' : okrRate >= 80 ? 'var(--warning)' : 'var(--danger)';

  return (
    <>
      <div className="control-bar">
        <div className="control-group">
          <span className="control-label">구분</span>
          <div>
            {DIRS.map((d) => (
              <button key={d} type="button" className={'control-btn' + (dash.direction === d ? ' active' : '')} onClick={() => setDash((s) => ({ ...s, direction: d }))}>{d}</button>
            ))}
          </div>
        </div>
        <div className="control-group" style={{ flexWrap: 'wrap' }}>
          <span className="control-label">기간</span>
          <PeriodButtons value={dash} onPeriod={setPeriod} onRange={setRange} />
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-accent': '#5C5FCE', '--kpi-bg': '#EEF0FC' }}>
          <div className="kpi-icon">📊</div>
          <div className="kpi-body">
            <div className="kpi-label">기간 내 처리완료</div>
            <div className="kpi-value">{done.length}<span className="kpi-unit">건</span></div>
            <div className="kpi-sub">전체 {filtered.length}건 중 ({pct(done.length, filtered.length)}%)</div>
          </div>
        </div>
        <div className="kpi-card" style={{ '--kpi-accent': '#5BC09C', '--kpi-bg': '#E8F6F0' }}>
          <div className="kpi-icon">⏱️</div>
          <div className="kpi-body">
            <div className="kpi-label">평균 처리시간 (AHT)</div>
            <div className="kpi-value">{ahtAvg}<span className="kpi-unit">{ahtAvg === '-' ? '' : 'h'}</span></div>
            <div className="kpi-sub">{ahtItems.length ? ahtItems.length + '건 기준 · 영업시간' : '데이터 없음'}</div>
          </div>
        </div>
        <div className="kpi-card" style={{ '--kpi-accent': '#9B8FE0', '--kpi-bg': '#F1EEFB' }}>
          <div className="kpi-icon">⏰</div>
          <div className="kpi-body">
            <div className="kpi-label">목표시간 준수율</div>
            <div className="kpi-value">{slaRate}<span className="kpi-unit">{slaRate === '-' ? '' : '%'}</span></div>
            <div className="kpi-sub">
              {sla.judged > 0
                ? <>충족 {sla.met} / 대상 {sla.judged}건 · 초과 <b style={{ color: 'var(--danger)' }}>{sla.over}</b>건</>
                : '판정 대상 없음'}
            </div>
          </div>
        </div>
        <div className="kpi-card" style={{ '--kpi-accent': '#F0B95E', '--kpi-bg': '#FDF3E0' }}>
          <div className="kpi-icon">⏳</div>
          <div className="kpi-body">
            <div className="kpi-label">확인 중</div>
            <div className="kpi-value">{pending}<span className="kpi-unit">건</span></div>
            <div className="kpi-sub">기간 내 미처리</div>
          </div>
        </div>
      </div>

      <div className="okr-card" id="cardSla">
        <div className="card-header">
          <div className="card-title"><span className="card-title-icon">⏰</span>유형별 목표 처리시간
            <span className="card-subtitle">· 인입 → 1차 응대(없으면 처리) 영업시간 기준 · 일반 1h / 컨설팅·개선 2h / 오류·작업·확인 4h</span>
          </div>
          <div className="card-actions">
            <button type="button" className="btn-export" onClick={copyWeeklyReport} title="현재 대시보드의 구분·기간 기준으로 주간보고용 불렛 문구를 복사합니다">📋 주간보고 문구 복사</button>
            <ViewToggle view={views.sla} onChange={(v) => setView('sla', v)} labels={['기간', '월별 추이']} />
          </div>
        </div>
        {views.sla === 'trend'
          ? <ChartBox config={slaTrendCfg} height={260} empty={months.length ? '해당 기간 판정 대상 데이터 없음' : null} />
          : <SlaCard filtered={filtered} dash={dash} setDash={setDash} onEdit={onEdit} />}
      </div>

      <div className="chart-card">
        <div className="card-header">
          <div className="card-title"><span className="card-title-icon">📑</span>유형별 문의 건수</div>
          <ViewToggle view={views.category} onChange={(v) => setView('category', v)} />
        </div>
        <ChartBox config={catCfg} height={views.category === 'distribution' ? 280 : 260} />
      </div>

      <div className="chart-card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div className="card-title"><span className="card-title-icon">🧩</span>모듈별 문의 건수</div>
          <ViewToggle view={views.module} onChange={(v) => setView('module', v)} />
        </div>
        <ChartBox config={modCfg.config} height={modCfg.height} />
      </div>

      <div className="chart-card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div className="card-title"><span className="card-title-icon">⏱️</span>평균 처리시간 (AHT)
            <span className="card-subtitle">· 영업시간 09–18시(점심 11:30–12:30 제외) 기준 · 월별 추이</span>
          </div>
        </div>
        <ChartBox config={ahtCfg} height={240} />
      </div>

      <div className="chart-grid-2" style={{ marginTop: 14 }}>
        <div className="chart-card">
          <div className="card-header">
            <div className="card-title"><span className="card-title-icon">📞</span>채널별</div>
            <ViewToggle view={views.channel} onChange={(v) => setView('channel', v)} />
          </div>
          <ChartBox config={chCfg} compact />
        </div>
        <div className="chart-card">
          <div className="card-header">
            <div className="card-title"><span className="card-title-icon">🏢</span>고객사 Top {Math.min(custTop.length, 8)}</div>
          </div>
          {custTop.length === 0 ? <div className="chart-empty">해당 기간 데이터 없음</div> : (
            <div className="cust-list">
              {custTop.map(([name, count], i) => (
                <div key={name} className="cust-row">
                  <div className="cust-rank" style={{ background: PALETTE[i % PALETTE.length] }}>{i + 1}</div>
                  <div className="cust-name">{name}</div>
                  <div className="cust-count">{count}건<span className="cust-pct">({pct(count, filtered.length)}%)</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="okr-card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div className="card-title"><span className="card-title-icon">🎯</span>1영업일 내 응답률 (OKR)
            <span className="card-subtitle">· 인입 후 24시간 이내 1차 응대 또는 처리 · 목표 95%</span>
          </div>
          <ViewToggle view={views.okr} onChange={(v) => setView('okr', v)} labels={['기간', '월별 추이']} />
        </div>
        {views.okr === 'trend' ? <ChartBox config={okrTrendCfg} height={240} /> : (
          <div className="okr-content">
            <div className="okr-rate">
              <div className="okr-rate-value" style={{ color: okrColor }}>
                {okrRate === null ? '-' : okrRate.toFixed(1)}<span className="okr-rate-pct">{okrRate === null ? '' : '%'}</span>
              </div>
              <div className="okr-rate-label">응답률</div>
              <div className="okr-rate-target">목표 95%</div>
            </div>
            <div className="okr-detail">
              <div className="okr-half good">
                <div className="okr-num" style={{ color: 'var(--success)' }}>{okr.within}<span className="okr-num-pct">건 ({pct(okr.within, okrTotal)}%)</span></div>
                <div className="okr-label" style={{ color: 'var(--success)' }}>1영업일 이내</div>
              </div>
              <div className="okr-half bad">
                <div className="okr-num" style={{ color: 'var(--danger)' }}>{okr.over}<span className="okr-num-pct">건 ({pct(okr.over, okrTotal)}%)</span></div>
                <div className="okr-label" style={{ color: 'var(--danger)' }}>1영업일 초과</div>
              </div>
              <div className="okr-bar"><div className="okr-bar-fill" style={{ width: (okrTotal > 0 ? okr.within / okrTotal * 100 : 0) + '%' }}></div></div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
