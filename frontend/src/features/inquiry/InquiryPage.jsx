import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/Toast';
import UserPicker from '@/components/UserPicker';
import useOwner, { withOwner } from '@/hooks/useOwner';
import { migrateCategory } from './inquiryCalc';
import { fetchInquiries } from './inquiryApi';
import InquiryForm from './InquiryForm';
import InquiryDashboard from './InquiryDashboard';
import InquiryList, { EMPTY_LIST_FILTERS } from './InquiryList';
import './InquiryPage.css';

/**
 * 문의 트래커 (기존 index.html) — 메뉴 키 cx
 * 탭 3개: 문의 등록 / 대시보드 / 전체 목록. 데이터는 한 번 읽어서 세 탭이 같이 쓴다.
 * 권한 01 은 '대상 사용자'를 바꿔 다른 사람의 문의를 볼 수 있다.
 *
 * 구성
 * - inquiryCalc.js   : 영업시간·목표시간(SLA)·기간 계산 (순수 함수)
 * - inquiryCharts.js : Chart.js 설정
 * - InquiryForm / InquiryDashboard(+SlaCard) / InquiryList : 탭 화면
 */
const TABS = [['input', '문의 등록'], ['dashboard', '대시보드'], ['list', '전체 목록']];

export default function InquiryPage() {
  const { me } = useAuth();
  const toast = useToast();
  const ownerState = useOwner('fd-inquiry-owner', '/inquiries/users');
  const { owner, ready } = ownerState;
  const [data, setData] = useState([]);
  const [tab, setTab] = useState('input');
  const [editing, setEditing] = useState(null);
  const [formKey, setFormKey] = useState(0); // 바꾸면 등록 폼이 초기화된다

  // 탭을 오가도 유지되는 대시보드 · 목록 선택값
  const [dash, setDash] = useState({
    direction: '전체', period: 'thisMonth', start: '', end: '',
    views: { sla: 'distribution', category: 'distribution', module: 'distribution', channel: 'distribution', okr: 'distribution' },
    slaFilter: '', slaShowAll: false
  });
  const [list, setList] = useState({ period: 'thisMonth', start: '', end: '', filters: EMPTY_LIST_FILTERS, sortKey: 'resolved', sortDir: 'desc', page: 1 });

  const listPath = withOwner('/inquiries', owner, me);
  const csvPath = withOwner('/inquiries/export.csv', owner, me);

  const load = useCallback(async function () {
    try {
      const arr = await fetchInquiries(listPath);
      const rows = Array.isArray(arr) ? arr : [];
      rows.forEach((d) => { d.category = migrateCategory(d.category); });
      setData(rows);
    } catch (e) {
      setData([]);
      toast('서버 데이터 로드 실패');
    }
  }, [listPath, toast]);

  // 대상 사용자가 정해지면(또는 바뀌면) 다시 읽고 폼 초기화
  useEffect(function () {
    if (!ready) return;
    load();
    setEditing(null);
    setFormKey((k) => k + 1);
  }, [ready, load]);

  function resetForm() {
    setEditing(null);
    setFormKey((k) => k + 1);
  }

  function startEdit(item) {
    setEditing(item);
    setFormKey((k) => k + 1);
    setTab('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const pending = data.filter((d) => d.status === '확인 중').length;

  return (
    <div className="inq-page">
      <header className="header">
        <div className="header-inner">
          <div className="header-left">
            <div className="header-label">WORK · INQUIRY</div>
            <div className="header-title">문의 트래커</div>
            <div className="header-sub">고객 문의 대응 및 KPI 관리</div>
          </div>
          <div className="header-right">
            <div className="header-stat">
              <div>전체 / 확인중</div>
              <div className="header-stat-num">{data.length} <span style={{ opacity: 0.5 }}>/</span> {pending}</div>
            </div>
          </div>
        </div>
      </header>

      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={'tab-btn' + (tab === key ? ' active' : '')} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      <div className="content">
        <UserPicker ownerState={ownerState} />

        {tab === 'input' && (
          <InquiryForm
            key={formKey}
            data={data}
            editing={editing}
            owner={owner || me.username}
            onSaved={() => { resetForm(); load(); }}
            onCancel={resetForm}
            onEdit={startEdit}
          />
        )}
        {tab === 'dashboard' && <InquiryDashboard data={data} dash={dash} setDash={setDash} onEdit={startEdit} />}
        {tab === 'list' && (
          <InquiryList
            data={data}
            list={list}
            setList={setList}
            owner={owner || me.username}
            csvPath={csvPath}
            onEdit={startEdit}
            onReload={load}
          />
        )}
      </div>

      <div className="footer">CX팀 문의 관리 트래커 · 데이터는 서버 DB에 저장됩니다</div>
    </div>
  );
}
