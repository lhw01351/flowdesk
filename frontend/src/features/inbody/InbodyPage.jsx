import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import PeriodBar from '@/components/PeriodBar';
import UserPicker from '@/components/UserPicker';
import Pager from '@/components/Pager';
import ChartCanvas from '@/components/ChartCanvas';
import usePeriod from '@/hooks/usePeriod';
import useOwner, { withOwner } from '@/hooks/useOwner';
import { inRange, today } from '@/utils/date';
import { pageSlice } from '@/utils/paging';
import { fmtNum } from '@/utils/format';
import InbodyForm, { NUMBER_FIELDS } from './InbodyForm';
import { compositionChart, diagnosisChart } from './inbodyCharts';
import { deleteRecord, fetchRecords, saveRecord } from './inbodyApi';
import './InbodyPage.css';

/**
 * 인바디 케어 (기존 health.html)
 * 탭 3개: 추이 차트 / 측정 입력 / 기록 목록. 권한 01 은 대상 사용자를 바꿔 볼 수 있다.
 */
const PAGE_SIZE = 15;
const NUM_NAMES = NUMBER_FIELDS.filter(Boolean).map((f) => f[0]);

/** 빈 폼 (기존 resetForm 의 기본값: 키 178, 남, 근육조절 0) */
function emptyForm() {
  const f = { id: '', measuredAt: today(), gender: '남', note: '' };
  NUM_NAMES.forEach((n) => { f[n] = ''; });
  f.heightCm = '178';
  f.muscleControlKg = '0';
  return f;
}

export default function InbodyPage() {
  const { me } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const period = usePeriod('fd-inbody-range');
  const ownerState = useOwner('fd-inbody-owner', '/inbody/users');
  const { owner, ready } = ownerState;

  const [tab, setTab] = useState('charts');
  const [allRecords, setAllRecords] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [listPage, setListPage] = useState(1);

  // 조회 주소는 문자열이라 대상 사용자가 바뀔 때만 달라진다 (아래 load 를 다시 만들 기준)
  const listPath = withOwner('/inbody', owner, me);

  /** 대상 사용자의 전체 기록 조회 (기간 필터는 화면에서) */
  const load = useCallback(async function () {
    try {
      const list = await fetchRecords(listPath);
      setAllRecords(Array.isArray(list) ? list : []);
    } catch (e) {
      toast(e.message || '기록을 불러오지 못했습니다');
    }
  }, [listPath, toast]);

  // 대상 사용자가 정해지면(또는 바뀌면) 다시 조회하고 폼은 비운다
  useEffect(function () {
    if (!ready) return;
    setForm(emptyForm());
    load();
  }, [ready, load]);

  // 기간 필터 결과 (오래된 순, 차트용)
  const records = useMemo(function () {
    return period.mode === 'all'
      ? allRecords.slice()
      : allRecords.filter((r) => inRange(r.measuredAt, period.from, period.to));
  }, [allRecords, period.mode, period.from, period.to]);

  // 기간이 바뀌면 목록 1페이지로
  useEffect(function () { setListPage(1); }, [records]);

  // 차트 설정은 records 가 바뀔 때만 새로 만든다 (매번 만들면 차트가 계속 다시 그려짐)
  const compConfig = useMemo(() => (records.length ? compositionChart(records) : null), [records]);
  const diagConfig = useMemo(() => (records.length ? diagnosisChart(records) : null), [records]);

  function setField(name, value) {
    setForm({ ...form, [name]: value });
  }

  function editRecord(r) {
    const f = { id: r.id, measuredAt: r.measuredAt || '', gender: r.gender || '남', note: r.note || '' };
    NUM_NAMES.forEach((n) => { f[n] = r[n] == null ? '' : String(r[n]); });
    setForm(f);
    setTab('form');
  }

  async function removeRecord(r) {
    if (!(await confirm({ title: '기록 삭제', message: '이 기록을 삭제할까요?' }))) return;
    try {
      await deleteRecord(r.id);
      toast('삭제 완료');
      await load();
    } catch (e) {
      toast('삭제 실패');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    // 빈 칸은 null, 나머지는 숫자로 바꿔서 보낸다
    const body = { measuredAt: form.measuredAt, gender: form.gender, note: form.note, createUser: owner || me.username };
    NUM_NAMES.forEach((n) => { body[n] = form[n] === '' ? null : Number(form[n]); });
    try {
      await saveRecord(form.id, body);
      toast(form.id ? '수정 완료' : '등록 완료');
      setForm(emptyForm());
      await load();
      setTab('list');
    } catch (err) {
      toast(err.message || '저장 실패');
    }
  }

  const rows = records.slice().reverse(); // 목록은 최신 순
  const slice = pageSlice(rows, listPage, PAGE_SIZE);
  const headerSub = (period.mode === 'all' ? '전체' : period.from + ' ~ ' + period.to) +
    ' · ' + records.length + '건 표시 (전체 ' + allRecords.length + '건)';

  return (
    <div className="inbody-page">
      <header className="fd-header">
        <div className="fd-header-label">INBODY CARE</div>
        <div className="fd-header-title">인바디 케어</div>
        <div className="fd-header-sub">{headerSub}</div>
      </header>

      <div className="fd-content">
        <UserPicker ownerState={ownerState} />
        <PeriodBar period={period} />
        <div className="fd-tabs">
          {[['charts', '추이 차트'], ['form', '측정 입력'], ['list', '기록 목록']].map(([key, label]) => (
            <button key={key} type="button" className={'fd-tab-btn' + (tab === key ? ' active' : '')} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {/* 조건부 렌더링: 선택된 탭만 그린다. 차트는 탭을 열 때 새로 만들어지므로 크기도 맞게 잡힌다 */}
        {tab === 'charts' && (
          <div className="fd-tab-pane active inbody-charts">
            <div className="fd-grid-2">
              <div className="fd-card">
                <div className="fd-card-title">체중 · 골격근 · 체지방</div>
                <div className="fd-card-desc">kg 단위 추이</div>
                <div className="fd-chart-wrap">
                  {compConfig ? <ChartCanvas config={compConfig} /> : <div className="fd-chart-empty">해당 기간 데이터 없음</div>}
                </div>
              </div>
              <div className="fd-card">
                <div className="fd-card-title">BMI · 체지방률 · 발달점수</div>
                <div className="fd-card-desc">진단 지표 추이</div>
                <div className="fd-chart-wrap">
                  {diagConfig ? <ChartCanvas config={diagConfig} /> : <div className="fd-chart-empty">해당 기간 데이터 없음</div>}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'form' && (
          <div className="fd-tab-pane active">
            <InbodyForm
              form={form}
              editing={!!form.id}
              onChange={setField}
              onSubmit={handleSubmit}
              onReset={() => setForm(emptyForm())}
            />
          </div>
        )}

        {tab === 'list' && (
          <div className="fd-tab-pane active">
            <div className="fd-card">
              <div className="fd-card-title">측정 기록</div>
              <div className="fd-card-desc">선택한 기간의 기록 (측정일 기준)</div>
              <div style={{ overflowX: 'auto' }}>
                <table className="fd-table">
                  <thead>
                    <tr>
                      <th>측정일</th><th>체중</th><th>골격근</th><th>체지방</th><th>체지방률</th>
                      <th>BMI</th><th>내장지방</th><th>점수</th><th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {!rows.length && (
                      <tr><td colSpan={9} style={{ textAlign: 'center', color: '#9B9DB0', padding: 28 }}>해당 기간 기록이 없습니다.</td></tr>
                    )}
                    {slice.items.map((r) => (
                      <tr key={r.id}>
                        <td>{r.measuredAt}</td>
                        <td>{fmtNum(r.weightKg)}</td>
                        <td>{fmtNum(r.skeletalMuscleKg)}</td>
                        <td>{fmtNum(r.bodyFatMassKg)}</td>
                        <td>{fmtNum(r.percentBodyFat)}%</td>
                        <td>{fmtNum(r.bmi)}</td>
                        <td>{r.visceralFatLevel != null ? r.visceralFatLevel : '-'}</td>
                        <td>{r.fitnessScore != null ? r.fitnessScore : '-'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" onClick={() => editRecord(r)}>수정</button>{' '}
                          <button type="button" className="fd-btn fd-btn-danger fd-btn-sm" onClick={() => removeRecord(r)}>삭제</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={slice.page} pages={slice.pages} total={slice.total} size={PAGE_SIZE} onGo={setListPage} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
