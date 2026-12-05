import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import ChatMessage from './ChatMessage';
import useChatSocket from './useChatSocket';
import { deleteChatMessage, fetchChatMessages, sendChatMessage, updateChatMessage, uploadChatFile } from './homeApi';
import { chatAssetUrl, extractImageUrls, fileNameFromUrl, isImageAtt, isImageUrl } from './chatUtils';

/**
 * 실시간 채팅 패널 내용
 * - 패널이 열려 있을 때만(active) 기록을 읽고 웹소켓에 연결한다. 닫으면 연결 해제.
 * - 첨부: 파일 선택 · 이미지 붙여넣기(Ctrl+V) · 이미지 주소 붙여넣기 (최대 5개, 파일당 5MB)
 *
 * [React 개념] 목록 state 를 함수로 갱신
 * - 소켓 메시지는 언제 올지 모르므로 setMessages(list => ...) 처럼 '이전 값'을 받아서 고친다.
 *   그래야 오래된 messages 값을 기준으로 덮어쓰는 실수가 없다.
 * @param active 패널이 열려 있는지
 */
const MAX_PENDING = 5;
const MAX_BYTES = 5 * 1024 * 1024;

/** 같은 id 가 있으면 교체, 없으면 뒤에 추가 */
function upsert(list, m) {
  const i = list.findIndex((x) => x.id === m.id);
  if (i < 0) return [...list, m];
  const next = list.slice();
  next[i] = m;
  return next;
}

export default function ChatPanel({ active }) {
  const { me } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [pending, setPending] = useState([]);
  const [viewer, setViewer] = useState(null); // { src, name, dl }
  const logRef = useRef(null);
  const fileRef = useRef(null);
  const stickBottom = useRef(true);

  /** 서버/소켓에서 온 메시지 반영 (삭제·수정·새 글) */
  const applyIncoming = useCallback(function (data) {
    if (!data) return;
    if (data.type === 'delete') { setMessages((l) => l.filter((x) => x.id !== data.id)); return; }
    if (data.type === 'update' && data.message) { setMessages((l) => upsert(l, data.message)); return; }
    if (data.id) { stickBottom.current = true; setMessages((l) => upsert(l, data)); }
  }, []);

  const socket = useChatSocket(applyIncoming);
  const { connect, disconnect, setStatusText } = socket;

  const loadHistory = useCallback(async function () {
    const list = await fetchChatMessages(80);
    stickBottom.current = true;
    setMessages(Array.isArray(list) ? list.filter((m) => m && m.id && !m.type) : []);
    setLoaded(true);
  }, []);

  // 패널을 열면 기록(처음 한 번) + 연결, 닫으면 연결 해제
  useEffect(function () {
    if (!active) {
      disconnect();
      setStatusText({ status: '', text: '연결 대기' });
      return;
    }
    (loaded ? Promise.resolve() : loadHistory())
      .catch(() => setStatusText({ status: 'err', text: '기록 로드 실패' }))
      .finally(() => connect(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // 새 메시지가 오면 맨 아래로
  useEffect(function () {
    if (stickBottom.current && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
      stickBottom.current = false;
    }
  }, [messages]);

  // 이미지 보기 ESC 닫기
  useEffect(function () {
    if (!viewer) return undefined;
    function onKey(e) { if (e.key === 'Escape') setViewer(null); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [viewer]);

  async function refreshConnection() {
    setStatusText({ status: '', text: '다시 연결 중…' });
    try {
      await loadHistory();
      connect(true);
      toast('채팅 연결을 갱신했습니다');
    } catch (e) {
      setStatusText({ status: 'err', text: '재연결 실패 · 다시 시도해 주세요' });
      toast('채팅 재연결 실패');
      connect(true);
    }
  }

  /** 미리보기용 blob 주소 정리 */
  function revoke(p) {
    if (p.previewUrl && String(p.previewUrl).indexOf('blob:') === 0) {
      try { URL.revokeObjectURL(p.previewUrl); } catch (e) { /* 무시 */ }
    }
  }

  async function uploadFile(file) {
    if (file.size > MAX_BYTES) { toast('파일은 최대 5MB까지 가능합니다'); return; }
    let preview = null;
    if (file.type && file.type.indexOf('image/') === 0) {
      try { preview = URL.createObjectURL(file); } catch (e) { /* 무시 */ }
    }
    try {
      const data = await uploadChatFile(file, file.name || 'paste-' + Date.now() + '.png');
      const item = { ...data, kind: 'file', previewUrl: preview || (isImageAtt(data) ? chatAssetUrl(data.url) : '') };
      setPending((l) => {
        if (l.length >= MAX_PENDING) { toast('한 번에 첨부 5개까지 가능합니다'); revoke(item); return l; }
        return [...l, item];
      });
    } catch (e) {
      if (preview) revoke({ previewUrl: preview });
      toast(e.message || '업로드 실패');
    }
  }

  function addImageUrl(url) {
    const u = String(url || '').trim();
    if (!isImageUrl(u)) return;
    setPending((l) => {
      if (l.some((p) => p.kind === 'url' && p.externalUrl === u)) return l;
      if (l.length >= MAX_PENDING) { toast('한 번에 첨부 5개까지 가능합니다'); return l; }
      return [...l, { kind: 'url', externalUrl: u, originalName: fileNameFromUrl(u), previewUrl: u, contentType: 'image/*' }];
    });
  }

  function onPaste(e) {
    const cd = e.clipboardData;
    if (!cd) return;
    const files = [];
    // files / items 중 하나만 사용 (둘 다 읽으면 같은 이미지가 2번 올라감)
    if (cd.files && cd.files.length) {
      Array.from(cd.files).forEach((f) => { if (f && (!f.type || f.type.indexOf('image/') === 0)) files.push(f); });
    } else if (cd.items) {
      Array.from(cd.items).forEach((it) => {
        if (it.kind === 'file' && it.type && it.type.indexOf('image/') === 0) {
          const blob = it.getAsFile();
          if (blob) files.push(blob);
        }
      });
    }
    if (files.length) {
      e.preventDefault();
      const seen = {};
      files.forEach((f, idx) => {
        const key = (f.type || '') + ':' + (f.size || 0) + ':' + (f.lastModified || 0) + ':' + (f.name || '');
        if (seen[key]) return;
        seen[key] = true;
        const file = f.name ? f : new File([f], 'capture-' + Date.now() + '-' + idx + '.png', { type: f.type || 'image/png' });
        uploadFile(file);
      });
      return;
    }
    // 이미지 주소만 붙여넣으면 첨부로
    const plain = cd.getData('text/plain') || '';
    const urls = extractImageUrls(plain);
    if (urls.length && (plain.replace(/\s+/g, '') === urls.join('').replace(/\s+/g, '') || (urls.length === 1 && plain.trim() === urls[0]))) {
      e.preventDefault();
      urls.forEach(addImageUrl);
    }
  }

  async function send() {
    let body = text.trim();
    const urlBlock = pending.filter((p) => p.kind === 'url' && p.externalUrl).map((p) => p.externalUrl).join('\n');
    if (urlBlock) body = body ? body + '\n' + urlBlock : urlBlock;
    const ids = pending.filter((p) => p.kind !== 'url' && p.id).map((p) => p.id);
    if (!body && !ids.length) return;
    const payload = { text: body, attachmentIds: ids };
    try {
      // 소켓이 연결돼 있으면 소켓으로(내 메시지도 /topic 으로 돌아옴), 아니면 HTTP 로
      if (!socket.send(payload)) {
        const msg = await sendChatMessage(payload);
        applyIncoming(msg);
      }
      setText('');
      pending.forEach(revoke);
      setPending([]);
    } catch (e) {
      toast(e.message || '전송 실패');
    }
  }

  async function saveEdit(id, newText) {
    try {
      const data = await updateChatMessage(id, newText);
      applyIncoming(data);
      toast('수정되었습니다');
      return true;
    } catch (e) {
      toast(e.message || '수정 실패');
      return false;
    }
  }

  async function remove(id) {
    const ok = await confirm({ title: '메시지 삭제', message: '정말로 삭제하시겠습니까?', okText: '확인', cancelText: '취소', danger: true });
    if (!ok) return;
    try {
      await deleteChatMessage(id);
      setMessages((l) => l.filter((x) => x.id !== id));
      toast('삭제되었습니다');
    } catch (e) {
      toast('삭제 실패');
    }
  }

  return (
    <>
      <div className={'chat-status' + (socket.status ? ' ' + socket.status : '')}>
        <span className="dot"></span>
        <span>{socket.statusText}</span>
        <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" title="연결 다시 시도" onClick={refreshConnection}>새로고침</button>
      </div>
      <div className="chat-log" aria-live="polite" ref={logRef}>
        {messages.map((m) => (
          <ChatMessage
            key={m.id}
            m={m}
            mine={m.username === me.username}
            onView={(src, name, dl) => setViewer({ src, name, dl })}
            onSave={saveEdit}
            onDelete={remove}
          />
        ))}
      </div>
      <div className={'chat-pending' + (pending.length ? ' show' : '')}>
        {pending.map((p, i) => (
          <span key={(p.id || p.externalUrl) + '-' + i} className="chip">
            {(p.previewUrl || (p.id && isImageAtt(p))) && <img src={p.previewUrl || chatAssetUrl(p.url || '/api/chat/files/' + p.id)} alt="" />}
            <span className="chip-name">{p.originalName || (p.kind === 'url' ? '이미지 URL' : 'file')}</span>
            <button type="button" aria-label="첨부 제거" onClick={() => { revoke(p); setPending((l) => l.filter((_, j) => j !== i)); }}>×</button>
          </span>
        ))}
      </div>
      <div className="chat-compose">
        <textarea
          placeholder="메시지 입력 · 이미지 URL/캡처는 Ctrl+V"
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={onPaste}
          onKeyDown={(e) => {
            // Enter 전송, Shift+Enter 줄바꿈 (한글 조합 중 Enter 는 무시)
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }}
        ></textarea>
        <div className="chat-compose-actions">
          <span className="hint">첨부 최대 5MB · 이미지/문서/ZIP · 클릭 시 다운로드</span>
          <input
            ref={fileRef}
            type="file"
            hidden
            multiple
            accept=".png,.jpg,.jpeg,.gif,.webp,.bmp,.pdf,.txt,.csv,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*"
            onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; files.forEach(uploadFile); }}
          />
          <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" onClick={() => fileRef.current.click()}>파일 첨부</button>
          <button type="button" className="fd-btn fd-btn-primary fd-btn-sm" onClick={send}>전송</button>
        </div>
      </div>

      <div className={'chat-img-viewer' + (viewer ? ' show' : '')} role="dialog" aria-modal="true" aria-label="이미지 보기" onClick={(e) => { if (e.target === e.currentTarget) setViewer(null); }}>
        {viewer && (
          <div className="chat-img-viewer-card">
            <div className="chat-img-viewer-head">
              <strong>{viewer.name || '이미지'}</strong>
              <div className="chat-img-viewer-actions">
                <a className="fd-btn fd-btn-ghost fd-btn-sm" href={viewer.dl || viewer.src} download={viewer.name || 'image'}>다운로드</a>
                <button type="button" className="fd-btn fd-btn-primary fd-btn-sm" onClick={() => setViewer(null)}>닫기</button>
              </div>
            </div>
            <div className="chat-img-viewer-body">
              <img src={viewer.src} alt={viewer.name || '미리보기'} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
