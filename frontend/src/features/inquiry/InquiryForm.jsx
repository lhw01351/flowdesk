import { useState } from 'react';
import { useToast } from '@/components/Toast';
import {
  CATEGORIES, CHANNELS, DIRECTIONS, EMPTY_FORM, MODULES, SLA_RULES, STATUSES, formatDate, nowLocal, primaryDateOf
} from './inquiryCalc';
import { saveInquiry } from './inquiryApi';
import LinkedPickerModal from './LinkedPickerModal';

/**
 * 문의 등록 탭: 등록/수정 폼 + 최근 등록 10건
 * - 부모가 key 를 바꾸면(등록 완료·취소·수정 시작) 폼 state 가 처음 값으로 다시 만들어진다.
 *
 * [React 개념] key 로 초기화
 * - 같은 컴포넌트라도 key 가 바뀌면 React 는 '다른 것'으로 보고 state 를 새로 만든다.
 *   그래서 resetForm() 같은 함수 없이 useState 초기값만으로 폼을 비울 수 있다.
 * @param data      전체 문의 (연관 문의·최근 목록용)
 * @param editing   수정할 문의 (null 이면 신규)
 * @param owner     저장할 대상 사용자 (createUser)
 * @param onSaved   저장 성공 후 () => void
 * @param onCancel  수정 취소 () => void
 * @param onEdit    최근 목록의 수정 버튼 (item) => void
 */

/** 문의 → 폼 값 (신규면 기본값 + 일시는 지금) */
function initialForm(item) {
  if (!item) {
    const n = nowLocal();
    return { ...EMPTY_FORM, inboundAt: n, firstResponseAt: n, resolvedAt: n, customer: '', reviewer: '', note: '' };
  }
  return {
    direction: item.direction || '인바운드',
    channel: item.channel,
    status: item.status,
    category: item.category,
    module: item.module,
    linkedId: item.linkedId || '',
    inboundAt: item.inboundAt || '',
    firstResponseAt: item.firstResponseAt || '',
    resolvedAt: item.resolvedAt || '',
    customer: item.customer || '',
    reviewer: item.reviewer || '',
    note: item.note || ''
  };
}

/** 알약 버튼 묶음 (하나만 선택) */
function PillGroup({ options, value, onChange }) {
  return (
    <div className="pill-group">
      {options.map((o) => (
        <button key={o} type="button" className={'pill' + (o === value ? ' active' : '')} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

export default function InquiryForm({ data, editing, owner, onSaved, onCancel, onEdit }) {
  const toast = useToast();
  const [form, setForm] = useState(() => initialForm(editing));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  function set(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  async function onSubmit() {
    const customer = form.customer.trim();
    if (!customer) { toast('고객사명을 입력해주세요.'); return; }
    if (!form.resolvedAt) { toast('처리일시를 입력해주세요.'); return; }
    const entry = {
      ...form,
      customer,
      firstResponseAt: form.firstResponseAt || '',
      reviewer: form.reviewer.trim(),
      note: form.note.trim(),
      linkedId: form.linkedId || '',
      createUser: owner || undefined
    };
    setSaving(true);
    try {
      await saveInquiry(editing ? editing.id : null, entry);
      toast(editing ? '수정 완료' : '등록 완료');
      onSaved();
    } catch (e) {
      toast(e.message || '저장 실패');
    } finally {
      setSaving(false);
    }
  }

  const rule = SLA_RULES[form.category];
  const linked = form.linkedId ? data.find((d) => d.id === form.linkedId) : null;
  const recent = data.slice(0, 10);

  return (
    <>
      <div className="form-card">
        <div className="form-title">{editing ? '✏️ 문의 수정' : '📝 문의 등록'}</div>

        <div className="field">
          <div className="field-label">구분 <span className="req">*</span></div>
          <PillGroup options={DIRECTIONS} value={form.direction} onChange={(v) => set('direction', v)} />
        </div>
        {form.direction === '아웃바운드' && (
          <div className="field">
            <div className="field-label">연관 문의</div>
            {linked ? (
              <div className="linked-selected">
                <div className="linked-selected-info">
                  <div className="linked-selected-title">{linked.customer}</div>
                  <div className="linked-selected-meta">{linked.category} · {linked.module} · {formatDate(linked.inboundAt || linked.resolvedAt)}</div>
                </div>
                <button type="button" className="btn-sm" onClick={() => setPickerOpen(true)}>변경</button>
                <button type="button" className="btn-sm danger" onClick={() => set('linkedId', '')}>해제</button>
              </div>
            ) : (
              <button type="button" className="btn-link-picker" onClick={() => setPickerOpen(true)}>
                연관 문의 선택 <span style={{ color: 'var(--text-ter)', fontWeight: 400 }}>(없음 - 순수 OB는 미선택)</span>
              </button>
            )}
          </div>
        )}
        <div className="field">
          <div className="field-label">채널 <span className="req">*</span></div>
          <PillGroup options={CHANNELS} value={form.channel} onChange={(v) => set('channel', v)} />
        </div>
        <div className="field">
          <div className="field-label">상태 <span className="req">*</span></div>
          <PillGroup options={STATUSES} value={form.status} onChange={(v) => set('status', v)} />
        </div>
        <div className="field">
          <div className="field-label">
            유형 <span className="req">*</span>
            <span className="tooltip-wrap">
              <button type="button" className="tooltip-btn" aria-label="유형 정의">?</button>
              <span className="tooltip-content">
                <strong>일반 문의</strong> · 별도 확인·테스트 없이 바로 답변 가능한 문의 (목표 1시간)<br />
                <strong>컨설팅 문의</strong> · 고객사 제도와 시스템 기능이 정확히 맞지 않아 우회 방법 안내 등 답변 전 테스트 세팅이 필요한 문의 (목표 2시간)<br />
                <strong>오류</strong> · 명백한 시스템 오류·버그 (목표 4시간)<br />
                <strong>개선요청</strong> · 기존 기능에 대한 개선 제안 (목표 2시간)<br />
                <strong>작업요청</strong> · 데이터 작업·설정 대행 등 개발팀의 실제 작업이 필요 (목표 4시간)<br />
                <strong>확인요청</strong> · 로그 확인 등 개발팀의 확인이 필요, 실제 작업은 없음 (목표 4시간)<br />
                ※ 목표시간은 인입 후 1차 응대일시(없으면 처리일시)까지의 영업시간(09–18시, 점심 11:30–12:30 제외) 기준
              </span>
            </span>
          </div>
          <PillGroup options={CATEGORIES} value={form.category} onChange={(v) => set('category', v)} />
          <div className="field-hint">{rule ? `⏰ 목표: 인입 후 영업시간 ${rule.hours}시간 이내 1차 응대 또는 처리` : ''}</div>
        </div>
        <div className="field">
          <div className="field-label">모듈 <span className="req">*</span></div>
          <PillGroup options={MODULES} value={form.module} onChange={(v) => set('module', v)} />
        </div>

        <div className="field">
          <div className="field-label">인입일시</div>
          <input type="datetime-local" className="input-field" value={form.inboundAt} onChange={(e) => set('inboundAt', e.target.value)} />
        </div>
        <div className="field">
          <div className="field-label">1차 응대일시</div>
          <input type="datetime-local" className="input-field" value={form.firstResponseAt} onChange={(e) => set('firstResponseAt', e.target.value)} />
        </div>
        <div className="field">
          <div className="field-label">처리일시 <span className="req">*</span></div>
          <input type="datetime-local" className="input-field" value={form.resolvedAt} onChange={(e) => set('resolvedAt', e.target.value)} />
        </div>
        <div className="field">
          <div className="field-label">고객사명 <span className="req">*</span></div>
          <input type="text" className="input-field" placeholder="고객사명 입력" value={form.customer} onChange={(e) => set('customer', e.target.value)} />
        </div>
        <div className="field">
          <div className="field-label">확인자</div>
          <input type="text" className="input-field" placeholder="개발팀 확인자 (선택)" value={form.reviewer} onChange={(e) => set('reviewer', e.target.value)} />
        </div>
        <div className="field">
          <div className="field-label">비고</div>
          <input type="text" className="input-field" placeholder="비고 (선택)" value={form.note} onChange={(e) => set('note', e.target.value)} />
        </div>

        <div className="btn-row">
          <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={saving} onClick={onSubmit}>{editing ? '수정 저장' : '등록'}</button>
          {editing && <button type="button" className="btn-secondary" onClick={onCancel}>취소</button>}
        </div>
      </div>

      {recent.length > 0 && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-sec)', marginBottom: 10, marginTop: 18 }}>📋 최근 등록 ({recent.length}건)</div>
          {recent.map((d) => (
            <div key={d.id} className="entry">
              <div className={'entry-dot ' + (d.status === '완료' ? 'done' : 'pending')}></div>
              <div className="entry-body">
                <div className="entry-title">
                  {d.direction === '아웃바운드' && (
                    <span style={{ display: 'inline-block', padding: '1px 6px', background: '#FDF0E2', color: '#B5852E', borderRadius: 3, fontSize: 9, fontWeight: 600, marginRight: 6 }}>OB</span>
                  )}
                  {d.customer} <span style={{ color: 'var(--text-ter)', fontWeight: 400 }}>· {d.category} · {d.module}</span>
                </div>
                <div className="entry-meta">{formatDate(primaryDateOf(d))} · {d.channel}</div>
              </div>
              <div className="entry-actions">
                <button type="button" className="btn-sm" onClick={() => onEdit(d)}>수정</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pickerOpen && (
        <LinkedPickerModal
          data={data}
          excludeId={editing ? editing.id : null}
          onSelect={(id) => { set('linkedId', id); setPickerOpen(false); }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
