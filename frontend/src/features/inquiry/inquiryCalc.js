/**
 * 문의 트래커 계산 모음 (기존 index.html 의 HELPERS · SLA · 기간 함수 그대로)
 * 화면(React)과 상관없는 순수 함수만 둔다 → 값만 넣으면 결과가 나오므로 테스트·재사용이 쉽다.
 */
import { loadJson, saveJson } from '@/utils/storage';

export const DIRECTIONS = ['인바운드', '아웃바운드'];
export const CHANNELS = ['온라인', '유선', '메일'];
export const STATUSES = ['완료', '확인 중'];
export const CATEGORIES = ['일반 문의', '컨설팅 문의', '오류', '개선요청', '작업요청', '확인요청'];
export const MODULES = ['인사평가', '개인성과', '조직성과', '조직평가', '대시보드', '인사관리', '업무', 'PMS', '온보딩', '기타'];

// 유형별 목표 처리시간 (인입 후 영업시간 기준)
// 모든 유형 공통: 1차 응대일시가 있으면 1차 응대일시로, 없으면 처리일시로 판정
export const SLA_GROUPS = [
  { key: 'g1', label: '일반 문의', hours: 1, cats: ['일반 문의'], color: '#9B8FE0' },
  { key: 'g2', label: '컨설팅 문의·개선요청', hours: 2, cats: ['컨설팅 문의', '개선요청'], color: '#F5A8C8' },
  { key: 'g4', label: '오류·작업요청·확인요청', hours: 4, cats: ['오류', '작업요청', '확인요청'], color: '#F5C45E' }
];
export const SLA_RULES = {};
SLA_GROUPS.forEach((g) => g.cats.forEach((c) => { SLA_RULES[c] = g; }));
export const SLA_STATES = { met: '충족', over: '초과', na: '판정 제외' };

// SR시스템 파스텔 팔레트
export const PALETTE = ['#9B8FE0', '#F5A8C8', '#F5C45E', '#7DD3C0', '#F47B7B', '#A8C8F5', '#F5BA8A', '#B5D89C', '#C8A8E0', '#B0B5C5'];
export const CHANNEL_COLORS = { 온라인: '#9B8FE0', 유선: '#F5A8C8', 메일: '#F5C45E' };

export const PERIODS = [
  { label: '이번 주', value: 'thisWeek' },
  { label: '지난 주', value: 'lastWeek' },
  { label: '이번 달', value: 'thisMonth' },
  { label: '지난 달', value: 'lastMonth' },
  { label: '3개월', value: '3m' },
  { label: '6개월', value: '6m' },
  { label: '1년', value: '1y' },
  { label: '전체', value: 'all' },
  { label: '직접 입력', value: 'custom' }
];
export const SHORT_PERIODS = ['thisWeek', 'lastWeek', 'thisMonth', 'lastMonth'];

export const EMPTY_FORM = { direction: '인바운드', channel: '온라인', status: '완료', category: '일반 문의', module: '인사평가', linkedId: '' };

// ── 기본 헬퍼
export function z(n) { return String(n).padStart(2, '0'); }
export function pct(num, total) { return total > 0 ? (num / total * 100).toFixed(1) : '0.0'; }
export function nowLocal() {
  const d = new Date();
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes());
}
export function formatDate(s) {
  if (!s) return '';
  const d = new Date(s);
  return d.getFullYear() + '.' + z(d.getMonth() + 1) + '.' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
}
/** 예전 유형명 '문의' → '일반 문의' */
export function migrateCategory(c) { return c === '문의' ? '일반 문의' : c; }
/** 대표 일시: 아웃바운드는 처리일시, 인바운드는 인입일시 우선 */
export function primaryDateOf(d) {
  return (d.direction || '인바운드') === '아웃바운드' ? (d.resolvedAt || d.inboundAt) : (d.inboundAt || d.resolvedAt);
}

// ── 영업시간 (09–18시, 점심 11:30–12:30 제외, 주말·공휴일 제외)
const BIZ_START = 9;
const BIZ_END = 18;
const LUNCH_START = 11.5;
const LUNCH_END = 12.5;
const BIZ_DAY_HOURS = (BIZ_END - BIZ_START) - (LUNCH_END - LUNCH_START);
const HOLIDAYS = [
  '2026-01-01', '2026-02-16', '2026-02-17', '2026-02-18',
  '2026-03-01', '2026-03-02', '2026-04-30',
  '2026-05-01', '2026-05-04', '2026-05-05', '2026-05-25',
  '2026-06-03', '2026-08-17',
  '2026-09-24', '2026-09-25',
  '2026-10-05', '2026-10-09', '2026-12-25',
  '2027-01-01', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08',
  '2027-03-01', '2027-05-05', '2027-05-13',
  '2027-06-06', '2027-08-15', '2027-08-16',
  '2027-10-03', '2027-10-04', '2027-10-14', '2027-10-15', '2027-10-16',
  '2027-12-25'
];
const HOLIDAY_SET = new Set(HOLIDAYS);

function isWeekend(d) { return d.getDay() === 0 || d.getDay() === 6; }
function isHoliday(d) {
  return HOLIDAY_SET.has(d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()));
}
function isBizDay(d) { return !isWeekend(d) && !isHoliday(d); }
// 해당 날짜 0시부터 d 시각까지 누적된 영업시간 (점심시간 제외)
function bizHoursInDay(d) {
  const h = d.getHours() + d.getMinutes() / 60;
  const worked = Math.min(Math.max(h, BIZ_START), BIZ_END) - BIZ_START;
  const lunch = Math.min(Math.max(h, LUNCH_START), LUNCH_END) - LUNCH_START;
  return worked - lunch;
}

/** 두 시각 사이 영업시간(h) */
export function bizHoursBetween(startStr, endStr) {
  if (!startStr || !endStr) return null;
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (e <= s) return 0;
  const sameDay = s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth() && s.getDate() === e.getDate();
  if (sameDay) {
    if (!isBizDay(s)) return 0;
    return Math.max(0, bizHoursInDay(e) - bizHoursInDay(s));
  }
  let total = 0;
  if (isBizDay(s)) total += BIZ_DAY_HOURS - bizHoursInDay(s);
  const cur = new Date(s);
  cur.setDate(cur.getDate() + 1);
  cur.setHours(0, 0, 0, 0);
  const endDay = new Date(e);
  endDay.setHours(0, 0, 0, 0);
  while (cur < endDay) {
    if (isBizDay(cur)) total += BIZ_DAY_HOURS;
    cur.setDate(cur.getDate() + 1);
  }
  if (isBizDay(e)) total += bizHoursInDay(e);
  return Math.max(0, total);
}

/** 두 시각 사이 시간(h)에서 주말·공휴일 24시간씩 뺀 값 (OKR 1영업일 판정용) */
export function calendarBizDaysBetween(startStr, endStr) {
  if (!startStr || !endStr) return null;
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (e <= s) return 0;
  const diffH = (e - s) / (1000 * 60 * 60);
  let nonBizH = 0;
  const cur = new Date(s);
  cur.setHours(0, 0, 0, 0);
  const endDay = new Date(e);
  endDay.setHours(23, 59, 59, 999);
  while (cur <= endDay) {
    if (!isBizDay(cur)) nonBizH += 24;
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(0, diffH - nonBizH);
}

// ── 목표 처리시간 판정
// 반환: { state:'met'|'over'|'na', mins, overMins, rule, basis, at, reason }
export function evalSla(d) {
  const rule = SLA_RULES[d.category];
  if (!rule) return { state: 'na', reason: '목표 미정의 유형' };
  if (!d.inboundAt) return { state: 'na', reason: '인입일시 없음' };
  // 판정은 유형으로만 결정 (상태 '완료'/'확인 중'은 영향 없음)
  let at = '';
  let basis = '';
  if (d.firstResponseAt) { at = d.firstResponseAt; basis = '1차 응대'; } else if (d.resolvedAt) { at = d.resolvedAt; basis = '처리'; }
  if (!at) return { state: 'na', reason: '판정 시각 없음' };
  const mins = Math.round(bizHoursBetween(d.inboundAt, at) * 60);
  const targetMins = rule.hours * 60;
  return { state: mins <= targetMins ? 'met' : 'over', mins, overMins: Math.max(0, mins - targetMins), rule, basis, at };
}

export function slaSummary(arr) {
  let met = 0;
  let over = 0;
  let na = 0;
  arr.forEach((d) => {
    const s = evalSla(d).state;
    if (s === 'met') met++; else if (s === 'over') over++; else na++;
  });
  const judged = met + over;
  return { met, over, na, judged, rate: judged > 0 ? met / judged * 100 : null };
}

export function fmtMins(m) {
  if (m < 60) return m + '분';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}시간 ${r}분` : `${h}시간`;
}

export function rateColor(rate) {
  if (rate === null) return 'var(--text-ter)';
  return rate >= 95 ? 'var(--success)' : rate >= 80 ? 'var(--warning)' : 'var(--danger)';
}

// ── 기간
function getWeekRange(offset) {
  const n = new Date();
  const day = n.getDay();
  const diff = n.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(n); mon.setDate(diff + offset * 7); mon.setHours(0, 0, 0, 0);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6); sun.setHours(23, 59, 59, 999);
  return [mon, sun];
}
function getMonthRange(offset) {
  const n = new Date();
  return [new Date(n.getFullYear(), n.getMonth() + offset, 1), new Date(n.getFullYear(), n.getMonth() + offset + 1, 0, 23, 59, 59, 999)];
}
function getMonthsBackRange(monthsBack) {
  const n = new Date();
  return [new Date(n.getFullYear(), n.getMonth() - (monthsBack - 1), 1, 0, 0, 0, 0), new Date(n.getFullYear(), n.getMonth() + 1, 0, 23, 59, 59, 999)];
}
function getPeriodRange(p) {
  switch (p) {
    case 'thisWeek': return getWeekRange(0);
    case 'lastWeek': return getWeekRange(-1);
    case 'thisMonth': return getMonthRange(0);
    case 'lastMonth': return getMonthRange(-1);
    case '3m': return getMonthsBackRange(3);
    case '6m': return getMonthsBackRange(6);
    case '1y': return getMonthsBackRange(12);
    default: return null;
  }
}

/**
 * 기간 필터 (처리일시, 없으면 인입일시 기준)
 * @param p { period, start, end } — start/end 는 직접 입력(yyyy-MM-dd)일 때만
 */
export function filterByPeriod(arr, p) {
  if (p.period === 'all') return arr;
  let range;
  if (p.period === 'custom') {
    if (!p.start || !p.end) return arr;
    range = [new Date(p.start + 'T00:00:00'), new Date(p.end + 'T23:59:59')];
  } else {
    range = getPeriodRange(p.period);
  }
  if (!range) return arr;
  return arr.filter((d) => { const dt = new Date(d.resolvedAt || d.inboundAt); return dt >= range[0] && dt <= range[1]; });
}

/** 추이용 월 구간 목록 (단기 기간이면 최근 6개월로 확장, 최대 12개월) */
export function getMonthsForPeriod(p, data) {
  let s;
  let e;
  if (p.period === 'custom') {
    if (!p.start || !p.end) return [];
    s = new Date(p.start + 'T00:00:00');
    e = new Date(p.end + 'T23:59:59');
  } else if (p.period === 'all') {
    const dates = data.map((d) => new Date(d.resolvedAt || d.inboundAt).getTime()).filter((t) => !isNaN(t));
    if (dates.length === 0) return [];
    s = new Date(Math.min(...dates));
    e = new Date(Math.max(...dates));
  } else if (SHORT_PERIODS.includes(p.period)) {
    [s, e] = getMonthsBackRange(6);
  } else {
    const range = getPeriodRange(p.period);
    if (!range) return [];
    [s, e] = range;
  }
  const months = [];
  const cur = new Date(s.getFullYear(), s.getMonth(), 1);
  const endLimit = new Date(e.getFullYear(), e.getMonth(), 1);
  while (cur <= endLimit) {
    const y = cur.getFullYear();
    const m = cur.getMonth();
    months.push({ label: y + '.' + z(m + 1), start: new Date(y, m, 1), end: new Date(y, m + 1, 0, 23, 59, 59, 999) });
    cur.setMonth(cur.getMonth() + 1);
  }
  return months.length > 12 ? months.slice(-12) : months;
}

/** 해당 월 구간에 속한 건 (처리일시, 없으면 인입일시 기준) */
export function inMonth(arr, m) {
  return arr.filter((d) => { const dt = new Date(d.resolvedAt || d.inboundAt); return dt >= m.start && dt <= m.end; });
}

/** 기간 버튼 이름 (직접 입력이면 'yyyy-MM-dd ~ yyyy-MM-dd') */
export function periodLabel(p) {
  if (p.period === 'custom') return (p.start && p.end) ? `${p.start} ~ ${p.end}` : '전체';
  return (PERIODS.find((x) => x.value === p.period) || {}).label || '';
}

// ── 직접 입력 기간 기억 (대시보드 / 전체목록 각각, 기존 키 그대로)
export const CUSTOM_RANGE_KEY_DASH = 'cx-custom-range-dash';
export const CUSTOM_RANGE_KEY_LIST = 'cx-custom-range-list';

function toDateInputValue(d) { return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }

/** 직접 입력으로 바꿀 때 시작/끝: 이미 있으면 그대로 → 기억된 값 → 최근 7일 */
export function ensureCustomRange(storageKey, start, end) {
  if (!start || !end) {
    const saved = loadJson(storageKey, null);
    if (saved && saved.start && saved.end) {
      start = saved.start; end = saved.end;
    } else {
      const to = new Date(); to.setHours(0, 0, 0, 0);
      const from = new Date(to); from.setDate(from.getDate() - 6);
      start = toDateInputValue(from); end = toDateInputValue(to);
    }
  }
  saveJson(storageKey, { start, end });
  return { start, end };
}

// ── 주간보고 문구 (불렛): 현재 대시보드의 구분·기간 기준
function fmtRate(rate) { return rate.toFixed(1).replace(/\.0$/, ''); }
export function buildWeeklyReportText(filtered) {
  const evals = filtered.map((d) => ({ d, r: evalSla(d) }));
  const sum = slaSummary(filtered);
  const lines = [];
  if (sum.judged === 0) {
    lines.push(`• CS 문의 처리 ${filtered.length}건: 목표시간 판정 대상 없음`);
  } else if (sum.over === 0) {
    lines.push(`• CS 문의 처리 ${filtered.length}건: 전건 목표시간 내 처리 (준수율 100%)`);
  } else {
    lines.push(`• CS 문의 처리 ${filtered.length}건: 목표시간 내 ${sum.met}건 / 초과 ${sum.over}건 (준수율 ${fmtRate(sum.rate)}%)`);
    const parts = CATEGORIES
      .map((cat) => ({ cat, items: evals.filter((x) => x.d.category === cat && x.r.state === 'over') }))
      .filter((x) => x.items.length)
      .sort((a, b) => b.items.length - a.items.length)
      .map(({ cat, items }) => {
        const avg = Math.round(items.reduce((s, x) => s + x.r.overMins, 0) / items.length);
        return `${cat} ${items.length}건(${items.length > 1 ? '평균 ' : ''}초과시간 ${fmtMins(avg)}, ★사유 기재★)`;
      });
    lines.push(`   - 초과: ${parts.join(', ')}`);
  }
  if (sum.na > 0) {
    const reasons = {};
    // 보고용 표현: 인입일시가 없는 건은 아웃바운드 건
    evals.forEach((x) => {
      if (x.r.state !== 'na') return;
      const label = (x.d.direction || '인바운드') === '아웃바운드' ? '아웃바운드' : x.r.reason;
      reasons[label] = (reasons[label] || 0) + 1;
    });
    lines.push(`   - 판정 제외 ${sum.na}건 (${Object.entries(reasons).map(([k, v]) => `${k} ${v}건`).join(', ')})`);
  }
  return lines.join('\n');
}

// ── 전체 목록 정렬
export const SORT_OPTIONS = [
  { key: 'resolved', label: '처리일시순' },
  { key: 'inbound', label: '인입일시순' },
  { key: 'registered', label: '등록순' }
];
export function sortList(arr, key, dirName) {
  const dir = dirName === 'desc' ? -1 : 1;
  return [...arr].sort((a, b) => {
    let va;
    let vb;
    switch (key) {
      case 'inbound':
        va = a.inboundAt ? new Date(a.inboundAt).getTime() : 0;
        vb = b.inboundAt ? new Date(b.inboundAt).getTime() : 0;
        break;
      case 'resolved':
        va = a.resolvedAt ? new Date(a.resolvedAt).getTime() : 0;
        vb = b.resolvedAt ? new Date(b.resolvedAt).getTime() : 0;
        break;
      default:
        va = parseInt(a.id, 10) || 0;
        vb = parseInt(b.id, 10) || 0;
    }
    return (va - vb) * dir;
  });
}

// ── CSV 가져오기
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') { current += '"'; i++; } else { inQuotes = false; }
      } else { current += ch; }
    } else if (ch === '"') { inQuotes = true; } else if (ch === ',') { result.push(current); current = ''; } else { current += ch; }
  }
  result.push(current);
  return result;
}

/**
 * CSV 텍스트 → 문의 목록. 이 트래커가 내보낸 새/구 형식만 허용
 * @returns {{ list: object[] } | { error: string }}
 */
export function parseInquiryCsv(raw) {
  const text = raw.replace(/^﻿/, '');
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length < 2) return { error: 'CSV 파일에 데이터가 없습니다.' };
  const headers = parseCSVLine(lines[0]);
  const newHeaders = ['구분', '채널', '상태', '유형', '모듈', '인입일시', '1차응대일시', '처리일시', '고객사명', '확인자', '비고', '연관문의ID'];
  const oldHeaders = ['인입경로', '상태', '구분', '모듈', '인입일시', '1차응대일시', '처리일시', '고객사명', '확인자', '비고'];
  let fieldMap;
  let isNewFormat;
  if (newHeaders.every((h, i) => headers[i] && headers[i].trim() === h)) {
    fieldMap = ['direction', 'channel', 'status', 'category', 'module', 'inboundAt', 'firstResponseAt', 'resolvedAt', 'customer', 'reviewer', 'note', 'linkedId'];
    isNewFormat = true;
  } else if (oldHeaders.every((h, i) => headers[i] && headers[i].trim() === h)) {
    fieldMap = ['channel', 'status', 'category', 'module', 'inboundAt', 'firstResponseAt', 'resolvedAt', 'customer', 'reviewer', 'note'];
    isNewFormat = false;
  } else {
    return { error: 'CSV 형식이 맞지 않습니다. 이 트래커에서 내보낸 파일을 사용해주세요.' };
  }
  const list = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCSVLine(lines[i]);
    if (vals.length < 8) continue;
    const entry = { id: Date.now().toString() + '-' + i };
    fieldMap.forEach((f, idx) => { entry[f] = (vals[idx] || '').trim(); });
    if (!isNewFormat) {
      entry.direction = '인바운드';
      entry.linkedId = '';
    }
    entry.category = migrateCategory(entry.category);
    if (!entry.customer) continue;
    list.push(entry);
  }
  if (list.length === 0) return { error: '가져올 데이터가 없습니다.' };
  return { list };
}
