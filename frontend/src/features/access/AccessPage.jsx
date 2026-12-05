import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import PeriodBar from '@/components/PeriodBar';
import Pager from '@/components/Pager';
import Clip from '@/components/Clip';
import StatPills from '@/components/StatPills';
import usePeriod from '@/hooks/usePeriod';
import { pageSlice } from '@/utils/paging';
import { userLabel } from '@/utils/format';
import { loadJson, saveJson } from '@/utils/storage';
import { deleteAllLogs, deleteLogs, fetchLogs, fetchUsers } from './accessApi';
import './AccessPage.css';

/**
 * 로그인 로그 (기존 access.html) — 권한 01
 * 기간·사용자·유형으로 조회하고, 체크한 기록을 삭제한다.
 *
 * [React 개념] 선택 상태
 * - 체크된 id 들을 Set 으로 들고 있으면 데스크톱 표와 모바일 카드가 같은 state 를 보므로
 *   기존처럼 두 체크박스를 손으로 맞출 필요가 없다.
 */
const RANGE_KEY = 'fd-access-range';
const PAGE_SIZE = 20;
const EVENT_LABEL = { LOGIN: '로그인', LOGOUT: '로그아웃', LOGIN_AS: '대리 로그인', PAGE: '페이지' };

function badgeClass(type) {
  if (type === 'LOGIN') return ' login';
  if (type === 'LOGOUT') return ' logout';
  if (type === 'LOGIN_AS') return ' login-as';
  return ' page';
}

/** 대리 로그인 기록은 gpsStatus 에 'by:관리자' 가 들어 있다 */
function loginAsBy(r) {
  return r.eventType === 'LOGIN_AS' && r.gpsStatus && String(r.gpsStatus).indexOf('by:') === 0 ? r.gpsStatus : '';
}

function Gps({ r }) {
  if (r.latitude != null && r.longitude != null) {
    const map = 'https://maps.google.com/?q=' + encodeURIComponent(r.latitude + ',' + r.longitude);
    return (
      <div className="gps">
        <a href={map} target="_blank" rel="noopener noreferrer">
          {Number(r.latitude).toFixed(5)}, {Number(r.longitude).toFixed(5)}
        </a>
        {r.gpsAccuracyM != null && <><br />정확도 ±{Math.round(r.gpsAccuracyM)}m</>}
      </div>
    );
  }
  return <span className="gps">{r.gpsStatus || '없음'}</span>;
}

export default function AccessPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const period = usePeriod(RANGE_KEY);
  // 사용자·유형 필터도 기간과 같은 키에 저장 (기존 화면과 공유)
  const [filter, setFilter] = useState(function () {
    const o = loadJson(RANGE_KEY, {}) || {};
    return { user: o.user || '', eventType: o.eventType || '' };
  });
  const [users, setUsers] = useState([]);
  const [rows, setRows] = useState([]);
  const [listPage, setListPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const listTopRef = useRef(null);

  // 필터용 사용자 목록은 처음 한 번
  useEffect(function () {
    fetchUsers().then((list) => setUsers(Array.isArray(list) ? list : [])).catch(() => setUsers([]));
  }, []);

  const load = useCallback(async function () {
    const params = { user: filter.user, eventType: filter.eventType };
    if (period.mode !== 'all' && period.from && period.to) {
      params.from = period.from;
      params.to = period.to;
    }
    try {
      const list = await fetchLogs(params);
      const arr = Array.isArray(list) ? list : [];
      setRows(arr);
      // 목록에서 사라진 id 는 선택에서도 뺀다
      setSelected((prev) => new Set(arr.filter((r) => prev.has(r.id)).map((r) => r.id)));
    } catch (e) {
      toast(e.message || '목록을 불러오지 못했습니다');
    }
  }, [period.mode, period.from, period.to, filter.user, filter.eventType, toast]);

  // 조건이 바뀌면 1페이지부터 다시 조회
  useEffect(function () {
    setListPage(1);
    load();
  }, [load]);

  function changeFilter(name, value) {
    const next = { ...filter, [name]: value };
    setFilter(next);
    saveJson(RANGE_KEY, { ...loadJson(RANGE_KEY, {}), user: next.user, eventType: next.eventType });
  }

  // 유형별 건수·사용자 수
  const stats = useMemo(function () {
    const c = { LOGIN: 0, LOGOUT: 0, LOGIN_AS: 0, PAGE: 0 };
    const u = new Set();
    rows.forEach((r) => {
      const t = r.eventType || 'PAGE';
      c[t] = (c[t] || 0) + 1;
      if (r.username) u.add(r.username);
    });
    return [
      ['전체', rows.length], ['로그인', c.LOGIN], ['로그아웃', c.LOGOUT],
      ['대리 로그인', c.LOGIN_AS], ['페이지', c.PAGE], ['사용자', u.size]
    ];
  }, [rows]);

  const slice = pageSlice(rows, listPage, PAGE_SIZE);
  const pageIds = slice.items.map((r) => r.id).filter(Boolean);
  const allOn = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOn = pageIds.some((id) => selected.has(id));

  /** 체크 하나 토글 (Set 도 새로 만들어야 React 가 바뀐 것을 안다) */
  function toggle(id, on) {
    const next = new Set(selected);
    if (on) next.add(id); else next.delete(id);
    setSelected(next);
  }

  /** 현재 페이지 전체 선택/해제 */
  function togglePage(on) {
    const next = new Set(selected);
    pageIds.forEach((id) => { if (on) next.add(id); else next.delete(id); });
    setSelected(next);
  }

  function goPage(p) {
    setListPage(p);
    if (listTopRef.current) listTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function removeSelected() {
    const ids = Array.from(selected);
    if (!ids.length) { toast('선택된 로그가 없습니다'); return; }
    const ok = await confirm({ title: '로그 삭제', message: '정말로 삭제하시겠습니까?\n선택한 ' + ids.length + '건이 삭제됩니다.' });
    if (!ok) return;
    try {
      const res = await deleteLogs(ids);
      setSelected(new Set());
      toast(((res && res.deleted != null) ? res.deleted : ids.length) + '건 삭제 완료');
      await load();
    } catch (e) {
      toast('삭제 실패');
    }
  }

  async function removeAll() {
    const ok = await confirm({ title: '전체 삭제', message: '정말로 삭제하시겠습니까?\n저장된 로그인 로그가 모두 삭제됩니다.' });
    if (!ok) return;
    try {
      const res = await deleteAllLogs();
      setSelected(new Set());
      toast(((res && res.deleted != null) ? res.deleted : rows.length) + '건 전체 삭제 완료');
      await load();
    } catch (e) {
      toast('전체 삭제 실패');
    }
  }

  const rangeText = period.mode === 'all' ? '전체' : period.from + ' ~ ' + period.to;

  return (
    <div className="access-page">
      <header className="fd-header">
        <div className="fd-header-label">LOGIN LOG</div>
        <div className="fd-header-title">로그인 로그</div>
        <div className="fd-header-sub">{rangeText} · {rows.length}건</div>
      </header>

      <div className="fd-content">
        <PeriodBar period={period} />
        <div className="fd-toolbar filter-row">
          <span className="fd-control-label">필터</span>
          <select value={filter.user} onChange={(e) => changeFilter('user', e.target.value)}>
            <option value="">전체 사용자</option>
            {users.map((u) => <option key={u.username} value={u.username}>{userLabel(u)}</option>)}
          </select>
          <select value={filter.eventType} onChange={(e) => changeFilter('eventType', e.target.value)}>
            <option value="">전체 유형</option>
            {Object.keys(EVENT_LABEL).map((k) => <option key={k} value={k}>{EVENT_LABEL[k]}</option>)}
          </select>
        </div>
        <StatPills items={stats} />

        <div className="fd-card" ref={listTopRef}>
          <div className="fd-card-title">접속 기록</div>
          <div className="fd-card-desc">{rows.length}건 · 사용자/메뉴/시각/기기</div>
          <div className="action-row">
            <div className="left"><span className="sel-count">선택 {selected.size}건</span></div>
            <div className="right">
              <button type="button" className="fd-btn fd-btn-danger fd-btn-sm" disabled={!selected.size} onClick={removeSelected}>선택 삭제</button>
              <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" onClick={removeAll}>전체 삭제</button>
            </div>
          </div>

          <div className="fd-table-wrap access-desktop">
            <table className="fd-table">
              <thead>
                <tr>
                  <th className="chk-cell">
                    <input
                      type="checkbox"
                      title="현재 페이지 전체 선택"
                      aria-label="현재 페이지 전체 선택"
                      checked={allOn}
                      // indeterminate(일부 선택)는 HTML 속성이 없어 DOM 에 직접 넣는다
                      ref={(el) => { if (el) el.indeterminate = !allOn && someOn; }}
                      onChange={(e) => togglePage(e.target.checked)}
                    />
                  </th>
                  <th>접속시각</th><th>유형</th><th>사용자</th><th>메뉴</th><th>페이지</th>
                  <th>기기</th><th>IP</th><th>GPS</th><th>User-Agent</th>
                </tr>
              </thead>
              <tbody>
                {!rows.length && (
                  <tr><td colSpan={10} style={{ textAlign: 'center', color: '#9B9DB0', padding: 32 }}>해당 조건의 기록이 없습니다.</td></tr>
                )}
                {slice.items.map((r) => {
                  const type = r.eventType || 'PAGE';
                  const by = loginAsBy(r);
                  return (
                    <tr key={r.id}>
                      <td className="chk-cell">
                        <input type="checkbox" aria-label="로그 선택" checked={selected.has(r.id)} onChange={(e) => toggle(r.id, e.target.checked)} />
                      </td>
                      <td className="fd-mono">{r.accessedAt || '-'}</td>
                      <td>
                        <span className={'fd-badge' + badgeClass(type)}>{EVENT_LABEL[type] || type}</span>
                        {by && <div style={{ fontSize: 10, color: 'var(--text-ter)', marginTop: 2 }}>{by}</div>}
                      </td>
                      <td><strong>{r.username || '-'}</strong></td>
                      <td>{r.menuNm || '-'}</td>
                      <td className="fd-mono"><Clip text={r.pagePath} /></td>
                      <td>{r.deviceType || '-'}</td>
                      <td className="fd-mono">{r.ipAddress || '-'}</td>
                      <td><Gps r={r} /></td>
                      <td className="ua"><Clip text={r.userAgent} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="access-mobile fd-mobile-list">
            {!rows.length && <div className="fd-empty">해당 조건의 기록이 없습니다.</div>}
            {slice.items.map((r) => {
              const type = r.eventType || 'PAGE';
              const by = loginAsBy(r);
              return (
                <div key={r.id} className="fd-mobile-card">
                  <div className="card-chk">
                    <input type="checkbox" aria-label="로그 선택" checked={selected.has(r.id)} onChange={(e) => toggle(r.id, e.target.checked)} />
                    <div className="card-body">
                      <div className="row1">
                        <div className="when">{r.accessedAt || '-'}</div>
                        <span className={'fd-badge' + badgeClass(type)}>{EVENT_LABEL[type] || type}</span>
                      </div>
                      <div className="meta">
                        <span className="k">사용자</span>
                        <span className="v"><strong>{r.username || '-'}</strong>{by && <span style={{ color: 'var(--text-ter)' }}> ({by})</span>}</span>
                        <span className="k">메뉴</span><span className="v">{r.menuNm || '-'}</span>
                        <span className="k">페이지</span><span className="v"><Clip text={r.pagePath} /></span>
                        <span className="k">기기</span><span className="v">{(r.deviceType || '-') + (r.ipAddress ? ' · ' + r.ipAddress : '')}</span>
                        <span className="k">GPS</span><span className="v"><Gps r={r} /></span>
                        <span className="k">UA</span><span className="v"><Clip text={r.userAgent} /></span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Pager page={slice.page} pages={slice.pages} total={slice.total} size={PAGE_SIZE} onGo={goPage} />
        </div>
      </div>
    </div>
  );
}
