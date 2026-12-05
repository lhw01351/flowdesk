import { useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import Pager from '@/components/Pager';
import { saveJson } from '@/utils/storage';
import PeriodButtons from './PeriodButtons';
import {
  CATEGORIES, CHANNELS, CUSTOM_RANGE_KEY_LIST, DIRECTIONS, MODULES, SLA_STATES, SORT_OPTIONS, STATUSES,
  ensureCustomRange, evalSla, filterByPeriod, fmtMins, formatDate, parseInquiryCsv, primaryDateOf, sortList
} from './inquiryCalc';
import { deleteInquiry, exportCsvUrl, importInquiries } from './inquiryApi';

/**
 * 전체 목록 탭: 기간 · 필터 · 정렬 · CSV 백업/복원 · 상세 카드 목록
 * @param data     전체 문의
 * @param list     { period, start, end, filters, sortKey, sortDir, page }  (부모 state)
 * @param setList  state 변경 함수
 * @param owner    대상 사용자 (CSV 복원 시 createUser)
 * @param csvPath  withOwner 적용된 '/inquiries/export.csv'
 * @param onEdit   (item) => void
 * @param onReload 저장·삭제 후 목록 다시 읽기
 */
const PAGE_SIZE = 15;
const FILTERS = [
  ['direction', '구분', DIRECTIONS],
  ['channel', '채널', CHANNELS],
  ['status', '상태', STATUSES],
  ['category', '유형', CATEGORIES],
  ['module', '모듈', MODULES],
  ['sla', '목표시간', Object.values(SLA_STATES)]
];
export const EMPTY_LIST_FILTERS = { direction: '전체', channel: '전체', status: '전체', category: '전체', module: '전체', sla: '전체' };

export default function InquiryList({ data, list, setList, owner, csvPath, onEdit, onReload }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const fileRef = useRef(null);
  const topRef = useRef(null);
  const f = list.filters;

  // 기간 → 필터 → 정렬
  let rows = filterByPeriod(data, list);
  if (f.direction !== '전체') rows = rows.filter((d) => (d.direction || '인바운드') === f.direction);
  if (f.channel !== '전체') rows = rows.filter((d) => d.channel === f.channel);
  if (f.status !== '전체') rows = rows.filter((d) => d.status === f.status);
  if (f.category !== '전체') rows = rows.filter((d) => d.category === f.category);
  if (f.module !== '전체') rows = rows.filter((d) => d.module === f.module);
  if (f.sla !== '전체') rows = rows.filter((d) => SLA_STATES[evalSla(d).state] === f.sla);
  rows = sortList(rows, list.sortKey, list.sortDir);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(list.page, pages);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilter = Object.keys(f).some((k) => f[k] !== '전체');

  function setPeriod(p) {
    setList((s) => ({ ...s, period: p, page: 1, ...(p === 'custom' ? ensureCustomRange(CUSTOM_RANGE_KEY_LIST, s.start, s.end) : {}) }));
  }
  function setRange(start, end) {
    saveJson(CUSTOM_RANGE_KEY_LIST, { start, end });
    setList((s) => ({ ...s, start, end, page: 1 }));
  }
  function setFilter(key, value) {
    setList((s) => ({ ...s, filters: { ...s.filters, [key]: value }, page: 1 }));
  }
  function toggleSort(key) {
    setList((s) => ({
      ...s,
      sortKey: key,
      sortDir: s.sortKey === key ? (s.sortDir === 'desc' ? 'asc' : 'desc') : 'desc',
      page: 1
    }));
  }

  async function onDelete(id) {
    try {
      await deleteInquiry(id);
      setDeleteConfirmId(null);
      toast('삭제 완료');
      onReload();
    } catch (e) {
      toast('삭제 실패');
    }
  }

  function exportCsv() {
    // 서버가 CSV 파일로 내려준다 (세션 쿠키 포함, 선택 사용자 기준)
    window.location.href = exportCsvUrl(csvPath);
    toast('CSV 다운로드 시작');
  }

  function importCsv(file) {
    const reader = new FileReader();
    reader.onload = async function (e) {
      const parsed = parseInquiryCsv(String(e.target.result || ''));
      if (parsed.error) { toast(parsed.error); return; }
      if (data.length > 0) {
        const ok = await confirm({
          title: 'CSV 가져오기',
          message: `현재 ${data.length}건의 데이터가 있습니다.\n기존 데이터를 삭제하고 CSV(${parsed.list.length}건)로 교체할까요?`,
          okText: '교체',
          danger: true
        });
        if (!ok) { toast('가져오기 취소됨'); return; }
      }
      try {
        const body = await importInquiries(parsed.list, owner);
        toast(((body && body.imported) || parsed.list.length) + '건 가져오기 완료');
        onReload();
      } catch (err) {
        toast('CSV 서버 저장 실패');
      }
    };
    reader.onerror = function () { toast('CSV 파일 읽기 오류'); };
    reader.readAsText(file, 'UTF-8');
  }

  return (
    <>
      <div className="control-bar">
        <div className="control-group" style={{ flexWrap: 'wrap' }}>
          <span className="control-label">기간</span>
          <PeriodButtons value={list} onPeriod={setPeriod} onRange={setRange} />
        </div>
      </div>

      <div className="filter-row">
        {FILTERS.map(([key, label, opts]) => (
          <div key={key} className="filter-group">
            <span className="filter-group-label">{label}</span>
            <select className="filter-select" value={f[key]} onChange={(e) => setFilter(key, e.target.value)}>
              <option value="전체">전체</option>
              {opts.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        ))}
        {hasFilter && (
          <button type="button" className="filter-reset" onClick={() => setList((s) => ({ ...s, filters: EMPTY_LIST_FILTERS, page: 1 }))}>초기화</button>
        )}
      </div>

      <div className="sort-row">
        <span className="sort-label">정렬</span>
        {SORT_OPTIONS.map((o) => {
          const active = list.sortKey === o.key;
          return (
            <button key={o.key} type="button" className={'sort-btn' + (active ? ' active' : '')} onClick={() => toggleSort(o.key)}>
              {o.label}{active && <> <span className="arrow">{list.sortDir === 'desc' ? '▼' : '▲'}</span></>}
            </button>
          );
        })}
      </div>

      <div className="export-row">
        <button
          type="button"
          className="btn-export"
          style={{ borderColor: 'var(--success)', background: 'var(--success-light)', color: 'var(--success)' }}
          onClick={() => { fileRef.current.value = ''; fileRef.current.click(); }}
        >
          CSV 가져오기 (복원)
        </button>
        <button type="button" className="btn-export" onClick={exportCsv}>CSV 다운로드 (백업)</button>
        <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={(e) => { if (e.target.files[0]) importCsv(e.target.files[0]); }} />
      </div>
      <div className="callout-box">
        <strong>📋 파일 업데이트 시 데이터 백업 방법</strong><br />
        ❶ <em>CSV 다운로드 (백업)</em> 클릭하여 현재 데이터 저장<br />
        ❷ 새 HTML 파일로 교체<br />
        ❸ <em>CSV 가져오기 (복원)</em> 클릭하여 백업 파일 선택 → 데이터 복원 완료
      </div>

      <div ref={topRef}>
        {rows.length === 0 ? <div className="chart-empty">해당 기간에 등록된 문의가 없습니다.</div> : (
          <>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-sec)', marginBottom: 10 }}>📋 목록 ({rows.length}건)</div>
            {pageRows.map((d) => {
              const direction = d.direction || '인바운드';
              const isOB = direction === '아웃바운드';
              const dateLabel = isOB ? '처리' : (d.inboundAt ? '인입' : '처리');
              const sla = evalSla(d);
              const linked = d.linkedId ? data.find((x) => x.id === d.linkedId) : null;
              const extra = [];
              if (d.inboundAt && isOB) extra.push('인입: ' + formatDate(d.inboundAt));
              if (d.firstResponseAt) extra.push('1차 응대: ' + formatDate(d.firstResponseAt));
              if (d.resolvedAt && !isOB && d.inboundAt) extra.push('처리: ' + formatDate(d.resolvedAt));
              if (d.reviewer) extra.push('확인자: ' + d.reviewer);
              if (d.note) extra.push('비고: ' + d.note);
              return (
                <div key={d.id} className="detail-card">
                  <div className="detail-top">
                    <div className={'entry-dot ' + (d.status === '완료' ? 'done' : 'pending')} style={{ marginTop: 5 }}></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{d.customer}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-ter)', marginTop: 2 }}>{dateLabel} {formatDate(primaryDateOf(d))}</div>
                    </div>
                    <div className="entry-actions">
                      <button type="button" className="btn-sm" onClick={() => onEdit(d)}>수정</button>
                      {/* 삭제는 두 번 눌러야 실행 (첫 클릭 → '확인' 버튼으로 바뀜) */}
                      {deleteConfirmId === d.id
                        ? <button type="button" className="btn-sm danger-confirm" onClick={() => onDelete(d.id)}>확인</button>
                        : <button type="button" className="btn-sm danger" onClick={() => setDeleteConfirmId(d.id)}>삭제</button>}
                    </div>
                  </div>
                  <div className="detail-tags">
                    <span className={'tag ' + (isOB ? 'tag-direction-out' : 'tag-direction-in')}>{direction}</span>
                    <span className="tag tag-primary">{d.channel}</span>
                    <span className={'tag ' + (d.status === '완료' ? 'tag-success' : 'tag-warning')}>{d.status}</span>
                    <span className="tag tag-primary">{d.category}</span>
                    <span className="tag tag-primary">{d.module}</span>
                    {sla.state === 'met' && <span className="tag tag-success">목표 내 · {fmtMins(sla.mins)}</span>}
                    {sla.state === 'over' && <span className="tag tag-danger">목표 초과 +{fmtMins(sla.overMins)}</span>}
                  </div>
                  {d.linkedId && (linked ? (
                    <div style={{ marginLeft: 18, marginTop: 6, padding: '7px 10px', background: 'var(--surface-alt)', borderLeft: '2px solid var(--primary)', borderRadius: 4, fontSize: 11, color: 'var(--text-sec)' }}>
                      <span style={{ color: 'var(--text-ter)', fontWeight: 600 }}>연관 문의:</span> {linked.customer} · {linked.category} · {formatDate(linked.inboundAt || linked.resolvedAt)}
                    </div>
                  ) : (
                    <div style={{ marginLeft: 18, marginTop: 6, fontSize: 11, color: 'var(--text-ter)' }}><em>연관 문의: (삭제된 건)</em></div>
                  ))}
                  {extra.length > 0 && (
                    <div className="detail-extra">
                      {extra.map((t, i) => <div key={i}>{t}</div>)}
                    </div>
                  )}
                </div>
              );
            })}
            <Pager
              page={page}
              pages={pages}
              total={rows.length}
              size={PAGE_SIZE}
              onGo={(p) => {
                setList((s) => ({ ...s, page: p }));
                if (topRef.current) topRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </>
        )}
      </div>
    </>
  );
}
