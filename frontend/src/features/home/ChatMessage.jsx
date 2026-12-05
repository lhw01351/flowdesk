import { useState } from 'react';
import { formatBytes } from '@/utils/format';
import { chatAssetUrl, extractImageUrls, fileNameFromUrl, isImageAtt } from './chatUtils';

/**
 * 채팅 메시지 한 개: 본문(이미지 주소는 썸네일) · 첨부 · 내 메시지면 수정/삭제
 * @param m        메시지 { id, username, displayName, createdAt, bodyText, attachments }
 * @param mine     내가 쓴 메시지인지
 * @param onView   이미지 크게 보기 (src, name, dlSrc) => void
 * @param onSave   수정 저장 (id, text) => Promise<boolean>
 * @param onDelete (id) => void
 */
export default function ChatMessage({ m, mine, onView, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const name = m.displayName || m.username || '사용자';

  // 본문: 이미지 주소는 빼서 썸네일로, 나머지는 글자로
  const raw = String(m.bodyText || '');
  const urls = extractImageUrls(raw);
  let leftover = raw;
  urls.forEach((u) => { leftover = leftover.split(u).join(' '); });
  if (urls.length) leftover = leftover.replace(/\s+/g, ' ').trim();
  const hasBody = !!raw;

  async function save() {
    if (await onSave(m.id, draft)) setEditing(false);
  }

  return (
    <div className={'chat-msg' + (mine ? ' me' : '')} data-id={m.id}>
      <div className="meta">{name} · {m.createdAt || ''}</div>
      {hasBody && !editing && (
        <div className="bubble">
          {leftover && <div className="chat-text-part">{leftover}</div>}
          {urls.map((u, i) => (
            <button key={i} type="button" className="chat-img-link" title="클릭하여 크게 보기" onClick={() => onView(u, fileNameFromUrl(u), u)}>
              <img src={u} alt={fileNameFromUrl(u)} loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {(m.attachments || []).length > 0 && (
        <div className="atts">
          {m.attachments.map((a) => {
            const base = chatAssetUrl(a.url || '/api/chat/files/' + a.id);
            const dl = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'dl=1';
            const fname = a.originalName || 'file';
            return isImageAtt(a) ? (
              <button key={a.id} type="button" className="att-img-wrap" title="클릭하여 크게 보기" onClick={() => onView(base, fname, dl)}>
                <img src={base} alt={fname} />
              </button>
            ) : (
              <a key={a.id} className="file-link" href={dl} download={fname}>{fname} ({formatBytes(a.sizeBytes)}) ↓</a>
            );
          })}
        </div>
      )}
      {editing && (
        <div className="chat-edit-box">
          <textarea maxLength={4000} value={draft} autoFocus onChange={(e) => setDraft(e.target.value)}></textarea>
          <div className="chat-edit-actions">
            <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" onClick={() => setEditing(false)}>취소</button>
            <button type="button" className="fd-btn fd-btn-primary fd-btn-sm" onClick={save}>저장</button>
          </div>
        </div>
      )}
      {mine && !editing && (
        <div className="msg-actions">
          <button type="button" className="btn-edit-msg" onClick={() => { setDraft(raw); setEditing(true); }}>수정</button>
          <button type="button" className="btn-del-msg" onClick={() => onDelete(m.id)}>🗑 삭제</button>
        </div>
      )}
    </div>
  );
}
