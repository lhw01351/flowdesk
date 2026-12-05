import { useRef } from 'react';
import { SLA_GROUPS, evalSla, fmtMins, formatDate, pct, rateColor, slaSummary } from './inquiryCalc';

/**
 * 유형별 목표 처리시간 — '기간' 보기 (요약 + 유형별 표 + 초과 건 목록)
 * - 초과 건수를 누르면 아래 목록이 그 유형만 보이도록 거른다(dash.slaFilter)
 * @param filtered 구분·기간으로 거른 문의
 */
const LIST_LIMIT = 10;
const DASH = <span className="sla-dash">-</span>;

export default function SlaCard({ filtered, dash, setDash, onEdit }) {
  const listRef = useRef(null);
  if (!filtered.length) return <div className="chart-empty">해당 기간 데이터 없음</div>;

  const evals = filtered.map((d) => ({ d, r: evalSla(d) }));
  const sum = slaSummary(filtered);
  const rateStr = sum.rate === null ? '-' : sum.rate.toFixed(1);
  const naReasons = {};
  evals.forEach((x) => { if (x.r.state === 'na') naReasons[x.r.reason] = (naReasons[x.r.reason] || 0) + 1; });
  const naText = Object.entries(naReasons).map(([k, v]) => `${k} ${v}건`).join(' · ');

  function toggleFilter(cat) {
    setDash((s) => ({ ...s, slaFilter: cat && s.slaFilter !== cat ? cat : '', slaShowAll: false }));
    if (cat && listRef.current) listRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  const allOver = evals
    .filter((x) => x.r.state === 'over' && (!dash.slaFilter || x.d.category === dash.slaFilter))
    .sort((a, b) => b.r.overMins - a.r.overMins);
  const shown = dash.slaShowAll ? allOver : allOver.slice(0, LIST_LIMIT);

  return (
    <>
      <div className="okr-content sla-summary">
        <div className="okr-rate">
          <div className="okr-rate-value" style={{ color: rateColor(sum.rate) }}>{rateStr}<span className="okr-rate-pct">{rateStr !== '-' ? '%' : ''}</span></div>
          <div className="okr-rate-label">목표시간 준수율</div>
          <div className="okr-rate-target">판정 대상 {sum.judged}건 기준</div>
        </div>
        <div className="okr-detail three">
          <div className="okr-half good">
            <div className="okr-num" style={{ color: 'var(--success)' }}>{sum.met}<span className="okr-num-pct">건 ({pct(sum.met, sum.judged)}%)</span></div>
            <div className="okr-label" style={{ color: 'var(--success)' }}>목표시간 내</div>
          </div>
          <div className="okr-half bad">
            <div className="okr-num" style={{ color: 'var(--danger)' }}>{sum.over}<span className="okr-num-pct">건 ({pct(sum.over, sum.judged)}%)</span></div>
            <div className="okr-label" style={{ color: 'var(--danger)' }}>목표시간 초과</div>
          </div>
          <div className="okr-half na">
            <div className="okr-num" style={{ color: 'var(--text-sec)' }}>{sum.na}<span className="okr-num-pct">건</span></div>
            <div className="okr-label" style={{ color: 'var(--text-ter)' }}>판정 제외</div>
          </div>
          <div className="okr-bar"><div className="okr-bar-fill" style={{ width: (sum.judged > 0 ? sum.met / sum.judged * 100 : 0) + '%' }}></div></div>
        </div>
      </div>

      <div className="sla-rows">
        <div className="sla-row head">
          <div>유형</div><div className="sla-target">목표</div><div className="sla-num">대상</div><div className="sla-num">충족</div><div className="sla-over-wrap">초과</div><div>준수율</div>
          <div className="sla-num" title="판정 대상 건의 인입 → 1차 응대(없으면 처리) 영업시간 평균">평균 처리시간</div>
          <div className="sla-num" title="목표시간을 초과한 건만 대상으로, 목표시간 대비 초과된 영업시간 평균">평균 초과시간</div>
        </div>
        {SLA_GROUPS.map((g) => g.cats.map((cat, ci) => {
          const items = evals.filter((x) => x.d.category === cat && x.r.state !== 'na');
          const met = items.filter((x) => x.r.state === 'met').length;
          const overItems = items.filter((x) => x.r.state === 'over').sort((a, b) => b.r.overMins - a.r.overMins);
          const rate = items.length ? met / items.length * 100 : null;
          const avgMins = items.length ? Math.round(items.reduce((s, x) => s + x.r.mins, 0) / items.length) : null;
          const avgOver = overItems.length ? Math.round(overItems.reduce((s, x) => s + x.r.overMins, 0) / overItems.length) : null;
          const sel = dash.slaFilter === cat;
          let overCell = DASH;
          if (items.length && !overItems.length) overCell = <span className="sla-dash">0</span>;
          if (overItems.length) {
            overCell = (
              <>
                <button type="button" className={'sla-over-btn' + (sel ? ' active' : '')} onClick={() => toggleFilter(cat)}>{overItems.length}</button>
                {/* 초과 건수 hover 툴팁: 초과시간 큰 순 최대 5건 */}
                <div className="sla-pop">
                  <div className="sla-pop-title">{cat} · 목표시간 초과 {overItems.length}건</div>
                  {overItems.slice(0, 5).map((x) => (
                    <div key={x.d.id} className="sla-pop-row">
                      <span className="sla-pop-date">{formatDate(x.d.inboundAt)}</span>
                      <span className="sla-pop-cust">{x.d.customer}</span>
                      <span className="sla-pop-over">+{fmtMins(x.r.overMins)}</span>
                    </div>
                  ))}
                  <div className="sla-pop-more">{overItems.length > 5 ? `외 ${overItems.length - 5}건 · ` : ''}클릭하면 아래 목록에서 이 유형만 볼 수 있습니다</div>
                </div>
              </>
            );
          }
          return (
            <div key={cat} className={'sla-row' + (ci === 0 ? ' group-start' : '') + (sel ? ' selected' : '')}>
              <div className="sla-cat">{cat}</div>
              <div className="sla-target">{g.hours}시간 이내 <small>· 1차 응대/처리</small></div>
              <div className="sla-num">{items.length || DASH}</div>
              <div className="sla-num sla-met-num">{items.length ? met : DASH}</div>
              <div className="sla-over-wrap">{overCell}</div>
              <div className="sla-bar-cell">
                <div className="sla-bar"><div className="sla-bar-fill" style={{ width: (rate === null ? 0 : rate) + '%', background: rateColor(rate) }}></div></div>
                <span className="sla-rate" style={{ color: rateColor(rate) }}>{rate === null ? '-' : rate.toFixed(0) + '%'}</span>
              </div>
              <div className="sla-num sla-avg">{avgMins === null ? DASH : fmtMins(avgMins)}</div>
              <div className="sla-num sla-avg sla-avg-over">{avgOver === null ? DASH : '+' + fmtMins(avgOver)}</div>
            </div>
          );
        }))}
      </div>

      <div className="sla-over-list" ref={listRef}>
        <div className="sla-over-head">
          <div className="sla-over-title">🚨 목표시간 초과 건 ({allOver.length}건)
            {dash.slaFilter && (
              <>
                <span className="tag tag-danger" style={{ margin: 0 }}>{dash.slaFilter}</span>
                <button type="button" className="btn-sm" onClick={() => toggleFilter('')}>필터 해제</button>
              </>
            )}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-ter)' }}>초과시간이 큰 순 · 유형별 초과 건수를 클릭하면 해당 유형만 표시</div>
        </div>
        {sum.over === 0 ? <div className="sla-all-ok">✅ 기간 내 목표시간을 초과한 건이 없습니다</div> : (
          <>
            <div className="sla-table-wrap">
              <table className="sla-table">
                <thead><tr><th>인입일시</th><th>고객사명</th><th>유형</th><th>모듈</th><th>판정 기준</th><th>소요(영업시간)</th><th>초과</th><th></th></tr></thead>
                <tbody>
                  {shown.map(({ d, r }) => (
                    <tr key={d.id}>
                      <td>{formatDate(d.inboundAt)}</td>
                      <td className="cust">{d.customer}</td>
                      <td className="sub">{d.category}</td>
                      <td className="sub">{d.module}</td>
                      <td className="sub">{r.basis} {formatDate(r.at)}</td>
                      <td>{fmtMins(r.mins)} <span style={{ color: 'var(--text-ter)', fontSize: 10 }}>/ 목표 {r.rule.hours}시간</span></td>
                      <td className="over">+{fmtMins(r.overMins)}</td>
                      <td className="act"><button type="button" className="btn-sm" onClick={() => onEdit(d)}>수정</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {allOver.length > LIST_LIMIT && (
              <div className="sla-more">
                <button type="button" className="btn-sm" onClick={() => setDash((s) => ({ ...s, slaShowAll: !s.slaShowAll }))}>
                  {dash.slaShowAll ? '접기' : `전체 보기 (${allOver.length}건)`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {sum.na > 0 && <div className="sla-note">※ 판정 제외 {sum.na}건 ({naText}): 인입일시가 없는 건은 준수율 계산에서 제외됩니다.</div>}
    </>
  );
}
