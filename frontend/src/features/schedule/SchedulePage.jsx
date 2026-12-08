import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import { shiftYm, todayYmd, ymd } from '@/features/home/calendar';
import ScheduleCalendar from './ScheduleCalendar';
import IcsImportCard from './IcsImportCard';
import { deleteSchedule, fetchMonth, saveSchedule } from './scheduleApi';
import './SchedulePage.css';

/**
 * 일정 (네이버 캘린더 가져오기 + 직접 등록)
 * 왼쪽: 월 달력 / 오른쪽: 선택한 날 목록 · 등록·수정 폼 · 네이버 .ics 가져오기
 *
 * - 네이버 일정(source=NAVER)은 보기·삭제만 된다. 수정은 네이버에서 하고 다시 가져온다.
 * - 직접 등록한 일정(source=LOCAL)은 여기서 등록·수정·삭제한다.
 * - 서버 일시 형식 'yyyy-MM-dd HH:mm' ↔ 입력칸(datetime-local) 형식 'yyyy-MM-ddTHH:mm'
 */
const EMPTY_FORM = { id: '', title: '', allDay: false, start: '', end: '', location: '', content: '' };

export default function SchedulePage() {
  const toast = useToast();
  const confirm = useConfirm();

  const today = todayYmd();
  const now = new Date();
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [list, setList] = useState([]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [form, setForm] = useState({ ...EMPTY_FORM, start: today + 'T09:00', end: today + 'T10:00' });

  // 날짜별 묶음: 여러 날에 걸친 일정은 걸친 날마다 넣는다 (이번 달 칸만)
  const byDate = useMemo(function () {
    const map = {};
    const last = new Date(view.year, view.month + 1, 0).getDate();
    list.forEach(function (s) {
      const from = String(s.startDt || '').substring(0, 10);
      const to = String(s.endDt || '').substring(0, 10) || from;
      for (let d = 1; d <= last; d++) {
        const key = ymd(view.year, view.month, d);
        if (key < from || key > to) continue;
        if (!map[key]) map[key] = [];
        map[key].push(s);
      }
    });
    return map;
  }, [list, view]);

  /** 보고 있는 달의 일정 다시 읽기 */
  const loadMonth = useCallback(async function (year, month) {
    try {
      const data = await fetchMonth(year, month + 1);
      setList((data && data.list) || []);
    } catch (e) {
      toast(e.message || '목록을 불러오지 못했습니다');
    }
  }, [toast]);

  useEffect(function () {
    loadMonth(view.year, view.month);
  }, [view, loadMonth]);

  function shiftMonth(delta) {
    setView(shiftYm(view.year, view.month, delta));
    setSelectedDate('');
  }

  /** 날짜 클릭: 새 일정 폼의 날짜도 그날로 맞춘다 (수정 중이면 폼은 그대로) */
  function selectDate(date) {
    setSelectedDate(date);
    if (!form.id) setForm(newForm(date, form.allDay));
  }

  function setField(name, value) {
    setForm({ ...form, [name]: value });
  }

  /** 하루 종일 켜고 끄기: 입력칸 형식(date ↔ datetime-local)에 맞게 값도 바꾼다 */
  function toggleAllDay(checked) {
    const sDate = form.start.substring(0, 10);
    const eDate = (form.end || form.start).substring(0, 10);
    setForm({
      ...form,
      allDay: checked,
      start: checked ? sDate : sDate + 'T09:00',
      end: checked ? eDate : eDate + 'T10:00'
    });
  }

  function resetForm() {
    setForm(newForm(selectedDate || today, false));
  }

  function editItem(s) {
    const allDay = s.allDayYn === 'Y';
    setForm({
      id: s.id,
      title: s.title || '',
      allDay,
      start: toInput(s.startDt, allDay),
      end: toInput(s.endDt, allDay),
      location: s.location || '',
      content: s.content || ''
    });
  }

  async function removeItem(s) {
    if (!(await confirm({ title: '일정 삭제', message: '"' + s.title + '" 일정을 삭제할까요?' }))) return;
    try {
      await deleteSchedule(s.id);
      toast('삭제됨');
      if (form.id === s.id) resetForm();
      await loadMonth(view.year, view.month);
    } catch (e) {
      toast(e.message || '삭제 실패');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const body = {
      title: form.title,
      allDayYn: form.allDay ? 'Y' : 'N',
      startDt: form.start.replace('T', ' '),
      endDt: (form.end || form.start).replace('T', ' '),
      location: form.location,
      content: form.content
    };
    let saved;
    try {
      saved = await saveSchedule(form.id, body);
    } catch (err) {
      toast(err.message || '저장 실패');
      return;
    }
    toast('저장됨');
    // 저장한 일정의 시작일로 이동해서 바로 보이게
    const date = String(saved.startDt).substring(0, 10);
    const p = date.split('-');
    setSelectedDate(date);
    setForm(newForm(date, false));
    if (+p[0] === view.year && +p[1] - 1 === view.month) {
      await loadMonth(view.year, view.month);
    } else {
      setView({ year: +p[0], month: +p[1] - 1 }); // 달이 바뀌면 useEffect 가 다시 조회
    }
  }

  const dayList = selectedDate ? (byDate[selectedDate] || []) : [];

  return (
    <>
      <header className="fd-header">
        <div className="fd-header-label">SCHEDULE</div>
        <div className="fd-header-title">일정</div>
        <div className="fd-header-sub">네이버 캘린더 일정을 가져오고, 내 일정을 직접 등록해 한 달력에서 봅니다</div>
      </header>

      <div className="fd-content">
        <div className="schedule-layout">
          <div className="fd-card">
            <div className="fd-card-title">캘린더</div>
            <div className="fd-card-desc">
              <span className="sch-legend naver"></span>네이버
              <span className="sch-legend local"></span>직접 등록
            </div>
            <ScheduleCalendar
              year={view.year}
              month={view.month}
              byDate={byDate}
              selectedDate={selectedDate}
              today={today}
              onSelect={selectDate}
              onShift={shiftMonth}
            />
          </div>

          <div>
            <div className="fd-card">
              <div className="fd-card-title">선택일 일정</div>
              <div className="fd-card-desc">{selectedDate ? selectedDate + ' · ' + dayList.length + '건' : '날짜를 선택하세요'}</div>
              {!selectedDate && <div className="fd-empty">선택된 날짜 없음</div>}
              {selectedDate && !dayList.length && <div className="fd-empty">일정이 없습니다.</div>}
              {dayList.map((s) => (
                <div key={s.id} className={'sch-item' + (s.source === 'NAVER' ? ' naver' : '')}>
                  <div className="ttl">
                    {s.source === 'NAVER' && <span className="sch-badge">네이버</span>}
                    {s.title}
                  </div>
                  <div className="meta">{timeText(s)}{s.location ? ' · ' + s.location : ''}{s.recurRule ? ' · 반복' : ''}</div>
                  {s.content && <div className="memo">{s.content}</div>}
                  <div className="acts">
                    {s.source !== 'NAVER' && (
                      <button type="button" className="fd-btn fd-btn-ghost" onClick={() => editItem(s)}>수정</button>
                    )}
                    <button type="button" className="fd-btn fd-btn-ghost" onClick={() => removeItem(s)}>삭제</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="fd-card">
              <div className="fd-card-title">{form.id ? '일정 수정' : '일정 등록'}</div>
              <div className="fd-card-desc">{form.id ? '직접 등록한 일정을 수정합니다' : 'FlowDesk 에서만 관리하는 내 일정을 추가합니다'}</div>
              <form onSubmit={handleSubmit}>
                <div className="fd-field">
                  <label htmlFor="schTitle">제목 <span className="req">*</span></label>
                  <input type="text" id="schTitle" maxLength={200} required value={form.title} onChange={(e) => setField('title', e.target.value)} />
                </div>
                <div className="fd-field fd-done-field">
                  <div className="fd-toggle-row">
                    <div className="fd-toggle-copy">
                      <span className="fd-toggle-title">하루 종일</span>
                      <span className="fd-toggle-desc">시간 없이 날짜만 지정합니다.</span>
                    </div>
                    <label className="fd-switch" htmlFor="schAllDay">
                      <input
                        type="checkbox"
                        id="schAllDay"
                        role="switch"
                        aria-label="하루 종일"
                        checked={form.allDay}
                        onChange={(e) => toggleAllDay(e.target.checked)}
                      />
                      <span className="fd-switch-track"></span>
                    </label>
                  </div>
                </div>
                <div className="sch-two">
                  <div className="fd-field">
                    <label htmlFor="schStart">시작 <span className="req">*</span></label>
                    <input type={form.allDay ? 'date' : 'datetime-local'} id="schStart" required value={form.start} onChange={(e) => setField('start', e.target.value)} />
                  </div>
                  <div className="fd-field">
                    <label htmlFor="schEnd">종료</label>
                    <input type={form.allDay ? 'date' : 'datetime-local'} id="schEnd" value={form.end} onChange={(e) => setField('end', e.target.value)} />
                  </div>
                </div>
                <div className="fd-field">
                  <label htmlFor="schLocation">장소</label>
                  <input type="text" id="schLocation" maxLength={300} value={form.location} onChange={(e) => setField('location', e.target.value)} />
                </div>
                <div className="fd-field">
                  <label htmlFor="schContent">메모</label>
                  <textarea id="schContent" rows={3} value={form.content} onChange={(e) => setField('content', e.target.value)} />
                </div>
                <div className="form-actions">
                  <button type="submit" className="fd-btn fd-btn-primary">저장</button>
                  <button type="button" className="fd-btn fd-btn-ghost" onClick={resetForm}>{form.id ? '수정 취소' : '초기화'}</button>
                </div>
              </form>
            </div>

            <IcsImportCard onDone={() => loadMonth(view.year, view.month)} />
          </div>
        </div>
      </div>
    </>
  );
}

/** 새 일정 폼 (기본 09:00 ~ 10:00) */
function newForm(date, allDay) {
  return {
    ...EMPTY_FORM,
    allDay,
    start: allDay ? date : date + 'T09:00',
    end: allDay ? date : date + 'T10:00'
  };
}

/** 서버 'yyyy-MM-dd HH:mm' → 입력칸 값 */
function toInput(dt, allDay) {
  const v = String(dt || '');
  return allDay ? v.substring(0, 10) : v.substring(0, 16).replace(' ', 'T');
}

/** 목록에 보일 시간 글자: 하루 종일 / 09:00 ~ 10:00 / 12-24 09:00 ~ 12-25 18:00 */
function timeText(s) {
  const sd = String(s.startDt).substring(0, 10);
  const ed = String(s.endDt).substring(0, 10);
  if (s.allDayYn === 'Y') {
    return sd === ed ? '하루 종일' : '하루 종일 (' + sd.substring(5) + ' ~ ' + ed.substring(5) + ')';
  }
  const st = String(s.startDt).substring(11, 16);
  const et = String(s.endDt).substring(11, 16);
  if (sd === ed) return st === et ? st : st + ' ~ ' + et;
  return sd.substring(5) + ' ' + st + ' ~ ' + ed.substring(5) + ' ' + et;
}
