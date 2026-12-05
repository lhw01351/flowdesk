import { useEffect, useRef, useState } from 'react';

/**
 * 긴 텍스트 말줄임 + 전체 보기 툴팁 (기존 cxClipHtml)
 * - 데스크톱: hover/focus 시 툴팁 (theme.css)
 * - 모바일(터치): 탭으로 열고 바깥 탭으로 닫기
 */
export default function Clip({ text, max = 10 }) {
  const full = text == null || text === '' ? '-' : String(text);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // 열려 있을 때만 바깥 클릭·ESC 로 닫기
  useEffect(function () {
    if (!open) return undefined;
    function onDoc(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    function onKey(e) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return function () {
      document.removeEventListener('click', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (full === '-' || full.length <= max) {
    return <span className="fd-clip fd-clip-plain">{full}</span>;
  }

  function onClick(e) {
    // 터치 기기에서만 탭 토글 (마우스는 hover 로 충분)
    const coarse = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
    if (!coarse) return;
    e.preventDefault();
    setOpen(!open);
  }

  return (
    <span
      ref={ref}
      className={'fd-clip' + (open ? ' is-open' : '')}
      tabIndex={0}
      role="button"
      aria-label="전체 텍스트 보기"
      title={full}
      onClick={onClick}
    >
      <span className="fd-clip-short">{full.slice(0, max) + '…'}</span>
      <span className="fd-clip-tip" role="tooltip">{full}</span>
    </span>
  );
}
