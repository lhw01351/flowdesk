import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/ConfirmDialog';
import Pager from '@/components/Pager';
import Clip from '@/components/Clip';
import StatPills from '@/components/StatPills';
import { pageSlice } from '@/utils/paging';
import { formatBytes } from '@/utils/format';
import { deleteAttachment, fetchAttachments, fileUrl } from './chatFilesApi';
import './ChatFilesPage.css';

/**
 * 채팅 첨부 (기존 chat-files.html) — 권한 01
 * 홈 채팅에 올라간 파일 현황을 보고 개별 삭제한다.
 * 데스크톱은 표, 모바일(900px 이하)은 카드로 같은 데이터를 보여준다.
 */
const PAGE_SIZE = 20;

function isImage(a) {
  const ct = String(a.contentType || '').toLowerCase();
  const n = String(a.originalName || '').toLowerCase();
  return ct.indexOf('image/') === 0 || /\.(png|jpe?g|gif|webp|bmp)$/i.test(n);
}

/** 이미지는 썸네일 링크, 그 외는 확장자 아이콘 */
function Preview({ a }) {
  const url = fileUrl(a);
  if (isImage(a)) {
    return <a href={url} target="_blank" rel="noopener noreferrer"><img className="thumb" src={url} alt="" /></a>;
  }
  const ext = String(a.originalName || '').split('.').pop() || 'FILE';
  return <div className="file-ico">{ext.slice(0, 4).toUpperCase()}</div>;
}

export default function ChatFilesPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [listPage, setListPage] = useState(1);

  const load = useCallback(async function () {
    try {
      const data = (await fetchAttachments()) || {};
      setRows(data.list || []);
      setStats(data.stats || {});
    } catch (e) {
      toast('목록을 불러오지 못했습니다');
    }
  }, [toast]);

  useEffect(function () { load(); }, [load]);

  async function onDelete(id) {
    const ok = await confirm({
      title: '첨부 삭제',
      message: '정말로 삭제하시겠습니까?\n선택한 첨부파일이 서버에서 삭제됩니다.',
      okText: '확인',
      cancelText: '취소',
      danger: true
    });
    if (!ok) return;
    try {
      await deleteAttachment(id);
      toast('첨부 삭제 완료');
      load();
    } catch (e) {
      toast('삭제 실패');
    }
  }

  const slice = pageSlice(rows, listPage, PAGE_SIZE);
  const totalBytes = formatBytes(stats.totalBytes || 0);

  // 표·카드에서 같이 쓰는 삭제 버튼 (컴포넌트가 아니라 JSX 를 돌려주는 함수)
  const delButton = (id) => <button type="button" className="fd-btn fd-btn-danger fd-btn-sm" onClick={() => onDelete(id)}>삭제</button>;

  return (
    <div className="cf-page">
      <header className="fd-header">
        <div className="fd-header-label">CHAT FILES</div>
        <div className="fd-header-title">채팅 첨부</div>
        <div className="fd-header-sub">업로드 {rows.length}건 · 총 {totalBytes}</div>
      </header>

      <div className="fd-content">
        <StatPills items={[['파일', stats.count || rows.length], ['총 용량', totalBytes]]} />
        <div className="fd-card">
          <div className="fd-card-title">업로드 목록</div>
          <div className="fd-card-desc">{rows.length}건</div>

          <div className="fd-table-wrap cf-desktop">
            <table className="fd-table">
              <thead>
                <tr><th>미리보기</th><th>파일명</th><th>업로더</th><th>용량</th><th>업로드 시각</th><th>메시지</th><th></th></tr>
              </thead>
              <tbody>
                {!rows.length && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#9B9DB0', padding: 32 }}>업로드된 첨부가 없습니다.</td></tr>
                )}
                {slice.items.map((a) => (
                  <tr key={a.id}>
                    <td><Preview a={a} /></td>
                    <td>
                      <div className="name-cell">{a.originalName || '-'}</div>
                      <div className="sub">{a.contentType || ''}</div>
                    </td>
                    <td>{a.uploadedBy || '-'}</td>
                    <td className="fd-mono">{formatBytes(a.sizeBytes)}</td>
                    <td className="fd-mono">{a.uploadedAt || '-'}</td>
                    <td className="fd-mono"><Clip text={a.messageId || '-'} max={10} /></td>
                    <td>{delButton(a.id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cf-mobile fd-mobile-list">
            {!rows.length && <div className="fd-empty">업로드된 첨부가 없습니다.</div>}
            {slice.items.map((a) => (
              <div key={a.id} className="fd-mobile-card">
                <div className="row1"><div className="when">{a.uploadedAt || '-'}</div></div>
                <div className="meta">
                  <span className="k">파일</span><span className="v"><strong>{a.originalName || '-'}</strong></span>
                  <span className="k">업로더</span><span className="v">{a.uploadedBy || '-'}</span>
                  <span className="k">용량</span><span className="v">{formatBytes(a.sizeBytes)}</span>
                  <span className="k">미리보기</span><span className="v"><Preview a={a} /></span>
                </div>
                <div style={{ marginTop: 10 }}>{delButton(a.id)}</div>
              </div>
            ))}
          </div>

          <Pager page={slice.page} pages={slice.pages} total={slice.total} size={PAGE_SIZE} onGo={setListPage} />
        </div>
      </div>
    </div>
  );
}
