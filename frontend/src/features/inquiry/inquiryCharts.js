/**
 * 문의 트래커 차트 설정 (기존 index.html 의 render*Chart 와 같은 색·옵션)
 * - 각 함수는 Chart.js config 를 돌려주고, 데이터가 없으면 null → 화면에서 '데이터 없음' 표시
 * - 기존에는 animation.onComplete 에서 라벨을 그렸는데, 여기서는 Chart.js 플러그인(afterDatasetsDraw)으로
 *   그려서 마우스 hover 로 다시 그려질 때도 라벨이 유지된다.
 */
import {
  CATEGORIES, CHANNELS, CHANNEL_COLORS, MODULES, PALETTE, SLA_GROUPS,
  bizHoursBetween, calendarBizDaysBetween, inMonth, pct, slaSummary
} from './inquiryCalc';

const LEGEND_BOTTOM = { position: 'bottom', labels: { font: { size: 11 }, padding: 8, boxWidth: 12, boxHeight: 12 } };
const STACK_SCALES = {
  x: { stacked: true, grid: { display: false } },
  y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#F0F2F8' } }
};
const PCT_SCALES = {
  x: { grid: { display: false } },
  y: { min: 0, max: 100, ticks: { callback: (v) => v + '%', font: { size: 10 } }, grid: { color: '#F0F2F8' } }
};

// ── 라벨 플러그인
/** 누적막대: 7% 이상 & 18px 이상 segment 안에 비율(%) */
const stackedBarLabels = {
  id: 'inqStackedLabels',
  afterDatasetsDraw(chart) {
    const ctx = chart.ctx;
    ctx.save();
    ctx.font = '700 10px "Noto Sans KR"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 3;
    const datasets = chart.data.datasets;
    for (let xi = 0; xi < chart.data.labels.length; xi++) {
      let monthTotal = 0;
      for (let di = 0; di < datasets.length; di++) monthTotal += (datasets[di].data[xi] || 0);
      if (monthTotal === 0) continue;
      for (let di = 0; di < datasets.length; di++) {
        const v = datasets[di].data[xi] || 0;
        const ratio = v / monthTotal * 100;
        if (v === 0 || ratio < 7) continue;
        const bar = chart.getDatasetMeta(di).data[xi];
        if (!bar || Math.abs(bar.base - bar.y) < 18) continue;
        ctx.fillText(`${ratio.toFixed(0)}%`, bar.x, (bar.y + bar.base) / 2);
      }
    }
    ctx.restore();
  }
};

/** 가로막대: '건수 (비율%)' — 막대 안쪽 끝(흰색), 짧으면 바깥(어두운색) */
function horizontalBarLabels(values, total) {
  return {
    id: 'inqBarLabels',
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 10px "Noto Sans KR"';
      ctx.textBaseline = 'middle';
      chart.getDatasetMeta(0).data.forEach((bar, i) => {
        const v = values[i];
        if (v === 0) return;
        const label = `${v} (${pct(v, total)}%)`;
        if (bar.x - bar.base >= ctx.measureText(label).width + 12) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(label, bar.x - 6, bar.y);
        } else {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#2B2D42';
          ctx.fillText(label, bar.x + 6, bar.y);
        }
      });
      ctx.restore();
    }
  };
}

/** 파이: 5% 이상 조각에 '항목명 / 비율%' */
function pieLabels(labels, values, total) {
  return {
    id: 'inqPieLabels',
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      chart.getDatasetMeta(0).data.forEach((arc, i) => {
        const v = values[i];
        const ratio = v / total * 100;
        if (v === 0 || ratio < 5) return;
        const { x, y, startAngle, endAngle, outerRadius, innerRadius } = arc.getProps(['x', 'y', 'startAngle', 'endAngle', 'outerRadius', 'innerRadius'], true);
        const mid = (startAngle + endAngle) / 2;
        const r = innerRadius + (outerRadius - innerRadius) * 0.6;
        const lx = x + Math.cos(mid) * r;
        const ly = y + Math.sin(mid) * r;
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 3;
        ctx.font = '700 11px "Noto Sans KR"';
        ctx.fillText(labels[i], lx, ly - 7);
        ctx.font = '600 10px "Noto Sans KR"';
        ctx.fillText(`${ratio.toFixed(1)}%`, lx, ly + 7);
      });
      ctx.restore();
    }
  };
}

/** 항목별 건수 (keys 순서, 모르는 값은 무시) */
function countBy(arr, field, keys) {
  const c = {};
  keys.forEach((k) => { c[k] = 0; });
  arr.forEach((d) => { if (c[d[field]] !== undefined) c[d[field]]++; });
  return c;
}

/** 파이 차트 공통 */
function pieConfig(keys, values, colors, legendPos) {
  const total = values.reduce((s, v) => s + v, 0);
  if (total === 0) return null;
  return {
    type: 'pie',
    data: {
      labels: keys.map((l, i) => `${l}  ${values[i]} (${pct(values[i], total)}%)`),
      datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: legendPos, labels: { font: { size: 11 }, padding: legendPos === 'right' ? 10 : 8, boxWidth: 12, boxHeight: 12 } },
        tooltip: { callbacks: { label: (ctx) => ` ${keys[ctx.dataIndex]}: ${ctx.parsed}건 (${pct(ctx.parsed, total)}%)` } }
      }
    },
    plugins: [pieLabels(keys, values, total)]
  };
}

/** 월별 누적막대 공통 */
function stackedConfig(months, keys, monthlyCounts, colorOf) {
  const monthTotals = monthlyCounts.map((mc) => keys.reduce((s, k) => s + mc[k], 0));
  return {
    type: 'bar',
    data: {
      labels: months.map((m) => m.label),
      datasets: keys.map((k, i) => ({ label: k, data: monthlyCounts.map((mc) => mc[k]), backgroundColor: colorOf(k, i), borderRadius: 3 }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: LEGEND_BOTTOM,
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y}건 (${pct(ctx.parsed.y, monthTotals[ctx.dataIndex] || 0)}%)` } }
      },
      scales: STACK_SCALES
    },
    plugins: [stackedBarLabels]
  };
}

/** 유형별: 분포(파이) / 추이(누적막대) */
export function categoryChart(view, dirFiltered, filtered, months) {
  if (view === 'distribution') {
    const c = countBy(filtered, 'category', CATEGORIES);
    return pieConfig(CATEGORIES, CATEGORIES.map((k) => c[k]), PALETTE.slice(0, CATEGORIES.length), 'right');
  }
  if (!months.length) return null;
  const counts = months.map((m) => countBy(inMonth(dirFiltered, m), 'category', CATEGORIES));
  return stackedConfig(months, CATEGORIES, counts, (k, i) => PALETTE[i]);
}

/** 모듈별: 분포(가로막대, 많은 순) / 추이(데이터 있는 모듈만 누적막대). 반환 { config, height } */
export function moduleChart(view, dirFiltered, filtered, months) {
  if (view === 'distribution') {
    const c = countBy(filtered, 'module', MODULES);
    const sorted = MODULES.map((m) => ({ name: m, value: c[m] })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
    const total = sorted.reduce((s, d) => s + d.value, 0);
    if (total === 0) return { config: null };
    const values = sorted.map((d) => d.value);
    return {
      height: Math.max(220, sorted.length * 32),
      config: {
        type: 'bar',
        data: {
          labels: sorted.map((d) => d.name),
          datasets: [{ data: values, backgroundColor: sorted.map((_, i) => PALETTE[i % PALETTE.length]), borderRadius: 4, barThickness: 18 }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.x}건 (${pct(ctx.parsed.x, total)}%)` } } },
          scales: {
            x: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#F0F2F8' } },
            y: { ticks: { font: { size: 11 } }, grid: { display: false } }
          }
        },
        plugins: [horizontalBarLabels(values, total)]
      }
    };
  }
  if (!months.length) return { config: null };
  const counts = months.map((m) => countBy(inMonth(dirFiltered, m), 'module', MODULES));
  const active = MODULES.filter((m) => counts.some((mc) => mc[m] > 0));
  if (!active.length) return { config: null };
  return { height: 260, config: stackedConfig(months, active, counts, (k) => PALETTE[MODULES.indexOf(k) % PALETTE.length]) };
}

/** 채널별: 분포(파이) / 추이(누적막대) */
export function channelChart(view, dirFiltered, filtered, months) {
  if (view === 'distribution') {
    const c = countBy(filtered, 'channel', CHANNELS);
    return pieConfig(CHANNELS, CHANNELS.map((k) => c[k]), CHANNELS.map((k) => CHANNEL_COLORS[k]), 'bottom');
  }
  if (!months.length) return null;
  const counts = months.map((m) => countBy(inMonth(dirFiltered, m), 'channel', CHANNELS));
  return stackedConfig(months, CHANNELS, counts, (k) => CHANNEL_COLORS[k]);
}

/** AHT: 월별 평균 처리시간 (완료 건, 처리일시 기준 월) */
export function ahtChart(dirFiltered, months) {
  if (!months.length) return null;
  const values = months.map((m) => {
    const items = dirFiltered.filter((d) => {
      if (d.status !== '완료' || !d.inboundAt || !d.resolvedAt) return false;
      const dt = new Date(d.resolvedAt);
      return dt >= m.start && dt <= m.end;
    });
    if (!items.length) return null;
    return parseFloat((items.reduce((s, d) => s + bizHoursBetween(d.inboundAt, d.resolvedAt), 0) / items.length).toFixed(1));
  });
  if (values.every((v) => v === null)) return null;
  return {
    type: 'line',
    data: {
      labels: months.map((m) => m.label),
      datasets: [{
        label: '평균 처리시간 (h)', data: values, borderColor: PALETTE[3], backgroundColor: PALETTE[3] + '33',
        tension: 0.3, pointRadius: 4, pointBackgroundColor: PALETTE[3], fill: true, spanGaps: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => (ctx.parsed.y != null ? ` ${ctx.parsed.y}h` : ' 데이터 없음') } } },
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: (v) => v + 'h', font: { size: 10 } }, grid: { color: '#F0F2F8' } } }
    }
  };
}

/** 목표시간 준수율 월별 추이 (전체 + 그룹별). 판정 대상이 하나도 없으면 null */
export function slaTrendChart(dirFiltered, months) {
  if (!months.length) return null;
  const monthItems = months.map((m) => inMonth(dirFiltered, m));
  const series = [
    { label: '전체', color: '#5C5FCE', width: 3, filter: () => true },
    ...SLA_GROUPS.map((g) => ({ label: `${g.label} (${g.hours}h)`, color: g.color, width: 2, filter: (d) => g.cats.includes(d.category) }))
  ];
  const stats = series.map((s) => monthItems.map((items) => slaSummary(items.filter(s.filter))));
  if (stats[0].every((st) => st.rate === null)) return null;
  return {
    type: 'line',
    data: {
      labels: months.map((m) => m.label),
      datasets: series.map((s, i) => ({
        label: s.label,
        data: stats[i].map((st) => (st.rate === null ? null : parseFloat(st.rate.toFixed(1)))),
        borderColor: s.color, backgroundColor: s.color, borderWidth: s.width,
        tension: 0.3, pointRadius: 4, pointBackgroundColor: s.color, fill: false, spanGaps: true
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: LEGEND_BOTTOM,
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const st = stats[ctx.datasetIndex][ctx.dataIndex];
              return ctx.parsed.y != null
                ? ` ${ctx.dataset.label}: ${ctx.parsed.y}% (충족 ${st.met}/${st.judged}건, 초과 ${st.over}건)`
                : ` ${ctx.dataset.label}: 데이터 없음`;
            }
          }
        }
      },
      scales: PCT_SCALES
    }
  };
}

/** 1영업일 내 응답 집계 { within, over } */
export function okrCount(arr) {
  let within = 0;
  let over = 0;
  arr.forEach((d) => {
    if (!d.inboundAt) return;
    const resp = d.firstResponseAt || d.resolvedAt;
    if (!resp) return;
    if (calendarBizDaysBetween(d.inboundAt, resp) <= 24) within++; else over++;
  });
  return { within, over };
}

/** OKR 응답률 월별 추이 + 목표 95% 점선 */
export function okrTrendChart(dirFiltered, months) {
  if (!months.length) return null;
  const rates = months.map((m) => {
    const { within, over } = okrCount(inMonth(dirFiltered, m));
    const t = within + over;
    return t > 0 ? parseFloat((within / t * 100).toFixed(1)) : null;
  });
  const labels = months.map((m) => m.label);
  return {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: '응답률 (%)', data: rates, borderColor: PALETTE[0], backgroundColor: PALETTE[0] + '33', tension: 0.3, pointRadius: 4, pointBackgroundColor: PALETTE[0], fill: true, spanGaps: true },
        { label: '목표 95%', data: labels.map(() => 95), borderColor: PALETTE[4], borderDash: [6, 4], pointRadius: 0, fill: false }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: LEGEND_BOTTOM,
        tooltip: { callbacks: { label: (ctx) => (ctx.parsed.y != null ? ` ${ctx.dataset.label}: ${ctx.parsed.y}%` : ' 데이터 없음') } }
      },
      scales: PCT_SCALES
    }
  };
}
