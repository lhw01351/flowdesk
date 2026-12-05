/**
 * 인바디 차트 설정 (기존 health.html 의 renderCharts 와 같은 색·옵션)
 * 화면 코드와 분리해서, 차트 모양만 바꿀 때 이 파일만 보면 되게 했다.
 */
const LEGEND = { position: 'bottom', labels: { boxWidth: 14, padding: 16, font: { size: 13 } } };
const TICK = { font: { size: 12 } };

/** 체중 · 골격근 · 체지방 (kg) */
export function compositionChart(records) {
  return {
    type: 'line',
    data: {
      labels: records.map((r) => r.measuredAt),
      datasets: [
        { label: '체중', data: records.map((r) => r.weightKg), borderColor: '#5C5FCE', tension: 0.35, fill: false },
        { label: '골격근', data: records.map((r) => r.skeletalMuscleKg), borderColor: '#7DD3C0', tension: 0.35, fill: false },
        { label: '체지방', data: records.map((r) => r.bodyFatMassKg), borderColor: '#F47B7B', tension: 0.35, fill: false }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: LEGEND },
      scales: { y: { ticks: TICK, grid: { color: '#F0F2F8' } }, x: { ticks: TICK, grid: { display: false } } }
    }
  };
}

/** BMI · 체지방률 · 발달점수 (점수는 오른쪽 축) */
export function diagnosisChart(records) {
  return {
    type: 'line',
    data: {
      labels: records.map((r) => r.measuredAt),
      datasets: [
        { label: 'BMI', data: records.map((r) => r.bmi), borderColor: '#9B8FE0', tension: 0.35, yAxisID: 'y' },
        { label: '체지방률%', data: records.map((r) => r.percentBodyFat), borderColor: '#F5A8C8', tension: 0.35, yAxisID: 'y' },
        { label: '발달점수', data: records.map((r) => r.fitnessScore), borderColor: '#F5C45E', tension: 0.35, yAxisID: 'y1' }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: LEGEND },
      scales: {
        y: { position: 'left', ticks: TICK, grid: { color: '#F0F2F8' } },
        y1: { position: 'right', ticks: TICK, grid: { display: false } },
        x: { ticks: TICK, grid: { display: false } }
      }
    }
  };
}
