import { useEffect, useRef, useState } from 'react';
import Pager from '@/components/Pager';
import { formatDate } from './inquiryCalc';

/**
 * 연관 문의 선택 팝업 (아웃바운드 등록 시)
 * - 검색은 고객사명·비고·유형·모듈, 구분 필터, 15건씩 페이지
 *
 * [React 개념] 한글 입력(IME)
 * - 기존 화면은 innerHTML 을 다시 그리면 input 이 새로 만들어져 한글 조합이 끊겨서 따로 처리했다.
 *   React 는 바뀐 부분만 고치고 input 은 그대로 두므로 그런 처리가 필요 없다.
 * @param data      전체 문의
 * @param excludeId 수정 중인 문의 id (자기 자신 제외)
 * @param onSelect  (id) => void
 * @param onClose   () => void
 */
const PAGE_SIZE = 15;
const DIRS = ['전체', '인바운드', '아웃바운드'];

export default function LinkedPickerModal({ data, excludeId, onSelect, onClose }) {
  const [search, setSearch] = useState('');
  const [dir, setDir] = useState('인바운드');
  const [page, setPage] = useState(1);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(function () { if (inputRef.current) inputRef.current.focus(); }, []);

  let candidates = data.filter((d) => d.id !== excludeId && (dir === '전체' || (d.direction || '인바운드') === dir));
  const q = search.trim().toLowerCase();
  if (q) {
    candidates = candidates.filter((d) => ['customer', 'note', 'category', 'module'].some((f) => (d[f] || '').toLowerCase().includes(q)));
  }
  candidates.sort((a, b) => new Date(b.inboundAt || b.resolvedAt || 0).getTime() - new Date(a.inboundAt || a.resolvedAt || 0).getTime());
  const pages = Math.max(1, Math.ceil(candidates.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const items = candidates.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">연관 문의 선택</div>
          <button type="button" className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body" ref={bodyRef}>
          <input
            ref={inputRef}
            type="text"
            className="modal-search"
            placeholder="고객사명, 비고, 유형, 모듈로 검색…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <div style={{ display: 'flex', gap: 5, marginBottom: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-ter)' }}>구분</span>
            {DIRS.map((d) => (
              <button key={d} type="button" className={'pill' + (dir === d ? ' active' : '')} style={{ padding: '3px 10px', fontSize: 11 }} onClick={() => { setDir(d); setPage(1); }}>{d}</button>
            ))}
          </div>
          {candidates.length > 0 && (
            <div style={{ fontSize: 11, color: 'var(--text-ter)', marginBottom: 8 }}>
              전체 {candidates.length}건{pages > 1 ? ` · ${cur}/${pages} 페이지` : ''}
            </div>
          )}
          {candidates.length === 0 && <div className="modal-list-empty">해당 조건의 문의가 없습니다.</div>}
          {items.map((d) => {
            const direction = d.direction || '인바운드';
            return (
              <div key={d.id} className="modal-item" onClick={() => onSelect(d.id)}>
                <div className="modal-item-title">{d.customer}</div>
                <div className="modal-item-meta">{formatDate(d.inboundAt || d.resolvedAt)}{d.note ? ' · ' + d.note : ''}</div>
                <div className="modal-item-tags">
                  <span className={'tag ' + (direction === '아웃바운드' ? 'tag-direction-out' : 'tag-direction-in')}>{direction}</span>
                  <span className="tag tag-primary">{d.channel}</span>
                  <span className="tag tag-primary">{d.category}</span>
                  <span className="tag tag-primary">{d.module}</span>
                </div>
              </div>
            );
          })}
          <Pager
            page={cur}
            pages={pages}
            total={candidates.length}
            size={PAGE_SIZE}
            onGo={(p) => { setPage(p); if (bodyRef.current) bodyRef.current.scrollTop = 0; }}
          />
        </div>
      </div>
    </div>
  );
}
