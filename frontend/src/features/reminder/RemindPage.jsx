import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import RemindCalendar from './RemindCalendar';
import { deleteReminder, fetchMonth, saveReminder } from './reminderApi';
import './RemindPage.css';

/**
 * 리마인드 (기존 remind.html)
 * 왼쪽 달력에서 날짜를 고르면 오른쪽 폼·목록이 그 날짜 기준으로 바뀐다.
 *
 * [React 개념]
 * - 서버 데이터(list)는 state 하나에만 두고, 날짜별 묶음(byDate)은 useMemo 로 계산해서 쓴다.
 *   (같은 데이터를 두 군데 state 에 두면 서로 어긋나기 쉽다)
 * - 폼 입력값은 객체 하나(form)로 관리하고, 바꿀 때는 {...form, 칸: 값} 으로 새 객체를 만든다.
 */
const EMPTY_FORM = { id: '', remindDate: '', title: '', content: '', done: false };

export default function RemindPage() {
  const toast = useToast();
  const confirm = useConfirm();

  const now = new Date();
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [list, setList] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  // 날짜별 묶음: list 가 바뀔 때만 다시 계산
  const byDate = useMemo(function () {
    const map = {};
    list.forEach(function (r) {
      const key = String(r.remindDate || '').substring(0, 10);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push(r);
    });
    return map;
  }, [list]);

  /** 보고 있는 달의 일정 다시 읽기 */
  const loadMonth = useCallback(async function (year, month) {
    try {
      const data = await fetchMonth(year, month + 1);
      setList((data && data.list) || []);
    } catch (e) {
      toast(e.message || '목록을 불러오지 못했습니다');
    }
  }, [toast]);

  // 달이 바뀔 때마다 목록 조회
  useEffect(function () {
    loadMonth(view.year, view.month);
  }, [view, loadMonth]);

  /** 이전/다음 달 */
  function shiftMonth(delta) {
    let y = view.year;
    let m = view.month + delta;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    setView({ year: y, month: m });
    setSelectedDate('');
    setForm(EMPTY_FORM);
  }

  /** 달력 날짜 클릭: 등록 폼의 날짜도 같이 맞춘다 */
  function selectDate(date) {
    setSelectedDate(date);
    setForm({ ...form, remindDate: date });
  }

  /** 입력칸 하나 변경 */
  function setField(name, value) {
    setForm({ ...form, [name]: value });
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM, remindDate: selectedDate });
  }

  function editItem(r) {
    setForm({
      id: r.id,
      remindDate: String(r.remindDate).substring(0, 10),
      title: r.title || '',
      content: r.content || '',
      done: r.doneYn === 'Y'
    });
  }

  async function removeItem(r) {
    if (!(await confirm({ title: '리마인드 삭제', message: '삭제할까요?' }))) return;
    try {
      await deleteReminder(r.id);
      toast('삭제됨');
      if (form.id === r.id) resetForm();
      await loadMonth(view.year, view.month);
    } catch (e) {
      toast('삭제 실패');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const body = {
      remindDate: form.remindDate,
      title: form.title,
      content: form.content,
      doneYn: form.done ? 'Y' : 'N'
    };
    try {
      await saveReminder(form.id, body);
    } catch (err) {
      toast(err.message || '저장 실패');
      return;
    }
    toast('저장됨');
    // 저장한 날짜의 달로 이동해서 바로 보이게
    const p = body.remindDate.split('-');
    const next = p.length === 3 ? { year: +p[0], month: +p[1] - 1 } : view;
    setSelectedDate(body.remindDate);
    setForm({ ...EMPTY_FORM, remindDate: body.remindDate });
    if (next.year === view.year && next.month === view.month) {
      await loadMonth(view.year, view.month);
    } else {
      setView(next); // 달이 바뀌면 useEffect 가 다시 조회
    }
  }

  const dayList = selectedDate ? (byDate[selectedDate] || []) : [];

  return (
    <>
      <header className="fd-header">
        <div className="fd-header-label">REMIND</div>
        <div className="fd-header-title">리마인드</div>
        <div className="fd-header-sub">일정 리마인드를 등록하고 캘린더로 확인합니다</div>
      </header>

      <div className="fd-content">
        <div className="remind-layout">
          <div className="fd-card">
            <div className="fd-card-title">캘린더</div>
            <div className="fd-card-desc">날짜를 클릭하면 해당일 목록·등록 폼에 반영됩니다</div>
            <RemindCalendar
              year={view.year}
              month={view.month}
              byDate={byDate}
              selectedDate={selectedDate}
              onSelect={selectDate}
              onShift={shiftMonth}
            />
          </div>

          <div>
            <div className="fd-card">
              <div className="fd-card-title">{form.id ? '리마인드 수정' : '리마인드 등록'}</div>
              <div className="fd-card-desc">{form.id ? '기존 일정을 수정합니다' : '선택한 날짜에 새 일정을 추가합니다'}</div>
              <form onSubmit={handleSubmit}>
                <div className="fd-field">
                  <label htmlFor="remindDate">날짜 <span className="req">*</span></label>
                  <input type="date" id="remindDate" required value={form.remindDate} onChange={(e) => setField('remindDate', e.target.value)} />
                </div>
                <div className="fd-field">
                  <label htmlFor="remindTitle">제목 <span className="req">*</span></label>
                  <input type="text" id="remindTitle" maxLength={200} required value={form.title} onChange={(e) => setField('title', e.target.value)} />
                </div>
                <div className="fd-field">
                  <label htmlFor="remindContent">내용</label>
                  <textarea id="remindContent" rows={3} placeholder="메모" value={form.content} onChange={(e) => setField('content', e.target.value)} />
                </div>
                <div className="fd-field fd-done-field">
                  <div className="fd-toggle-row">
                    <div className="fd-toggle-copy">
                      <span className="fd-toggle-title">완료 여부</span>
                      <span className="fd-toggle-desc">완료된 리마인드로 표시합니다.</span>
                    </div>
                    <label className="fd-switch" htmlFor="remindDone">
                      {/* 체크박스는 value 대신 checked 로 연결 */}
                      <input
                        type="checkbox"
                        id="remindDone"
                        role="switch"
                        aria-label="완료 여부"
                        checked={form.done}
                        onChange={(e) => setField('done', e.target.checked)}
                      />
                      <span className="fd-switch-track"></span>
                    </label>
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="fd-btn fd-btn-primary">저장</button>
                  <button type="button" className="fd-btn fd-btn-ghost" onClick={resetForm}>초기화</button>
                </div>
              </form>
            </div>

            <div className="fd-card">
              <div className="fd-card-title">선택일 목록</div>
              <div className="fd-card-desc">{selectedDate ? selectedDate + ' · ' + dayList.length + '건' : '날짜를 선택하세요'}</div>
              {!selectedDate && <div className="fd-empty">선택된 날짜 없음</div>}
              {selectedDate && !dayList.length && <div className="fd-empty">등록된 리마인드가 없습니다.</div>}
              {dayList.map((r) => (
                <div key={r.id} className={'remind-item' + (r.doneYn === 'Y' ? ' done' : '')}>
                  <div className="ttl">{r.title}</div>
                  <div className="meta">{(r.doneYn === 'Y' ? '완료 · ' : '') + (r.content || '')}</div>
                  <div className="acts">
                    <button type="button" className="fd-btn fd-btn-ghost" onClick={() => editItem(r)}>수정</button>
                    <button type="button" className="fd-btn fd-btn-ghost" onClick={() => removeItem(r)}>삭제</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
