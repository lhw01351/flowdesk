import { useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import { deleteImported, importIcs } from './scheduleApi';

/**
 * 네이버 캘린더 가져오기 카드
 * 1) 네이버 캘린더(PC)에서 .ics 로 내보내기 → 2) 여기서 파일 선택 후 가져오기
 * 같은 파일을 다시 올려도 UID 로 비교해서 중복 저장하지 않는다 (바뀐 일정만 수정).
 * @param onDone 가져오기·삭제 후 목록을 다시 읽도록 부모에게 알림
 */
export default function IcsImportCard({ onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  // 파일 input 은 값(value)을 React 로 제어할 수 없어서 ref 로 직접 비운다
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function handleImport() {
    if (!file) {
      toast('.ics 파일을 선택하세요');
      return;
    }
    setBusy(true);
    try {
      const r = await importIcs(file);
      setResult(r);
      toast('가져오기 완료');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      onDone();
    } catch (e) {
      toast(e.message || '가져오기 실패');
    } finally {
      setBusy(false);
    }
  }

  async function handleClear() {
    const ok = await confirm({
      title: '네이버 일정 전체 삭제',
      message: '가져온 네이버 일정을 모두 지웁니다. (직접 등록한 일정은 그대로) 계속할까요?'
    });
    if (!ok) return;
    try {
      const r = await deleteImported();
      setResult(null);
      toast('네이버 일정 ' + ((r && r.deleted) || 0) + '건 삭제됨');
      onDone();
    } catch (e) {
      toast(e.message || '삭제 실패');
    }
  }

  return (
    <div className="fd-card">
      <div className="fd-card-title">네이버 캘린더 가져오기</div>
      <div className="fd-card-desc">
        네이버 캘린더(PC) → 내 캘린더 이름 옆 화살표 → 가져오기/내보내기 → 내보내기로 받은 .ics 파일을 올리세요
      </div>
      <div className="sch-import-row">
        <input
          ref={fileRef}
          type="file"
          accept=".ics,text/calendar"
          onChange={(e) => setFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
        />
        <button type="button" className="fd-btn fd-btn-primary" disabled={busy} onClick={handleImport}>
          {busy ? '가져오는 중…' : '가져오기'}
        </button>
      </div>
      {result && (
        <div className="sch-import-result">
          전체 {result.total}건 · 새로 추가 {result.inserted} · 수정 {result.updated} · 변경 없음 {result.skipped}
        </div>
      )}
      <div className="sch-import-help">
        네이버에서 지운 일정은 자동으로 지워지지 않습니다. 맞추려면 아래 버튼으로 전체 삭제 후 다시 가져오세요.
      </div>
      <button type="button" className="fd-btn fd-btn-ghost" onClick={handleClear}>가져온 네이버 일정 전체 삭제</button>
    </div>
  );
}
