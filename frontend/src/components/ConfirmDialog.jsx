import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

/**
 * 확인 다이얼로그 (기존 cxConfirm, window.confirm 대체)
 * 사용: const confirm = useConfirm();
 *       if (!(await confirm({ message: '삭제할까요?' }))) return;
 *
 * [React 개념] Promise 로 답 받기
 * - 열 때 resolve 함수를 ref 에 보관해 두었다가, 버튼을 누르면 그 함수로 true/false 를 돌려준다.
 */
const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  // opts: 지금 열린 다이얼로그 설정. null 이면 닫힘
  const [opts, setOpts] = useState(null);
  const [visible, setVisible] = useState(false);
  const resolveRef = useRef(null);
  const okRef = useRef(null);

  const confirm = useCallback(function (options) {
    return new Promise(function (resolve) {
      // 이미 열려 있던 것은 취소 처리
      if (resolveRef.current) resolveRef.current(false);
      resolveRef.current = resolve;
      setOpts(options || {});
    });
  }, []);

  const close = useCallback(function (result) {
    setVisible(false);
    const resolve = resolveRef.current;
    resolveRef.current = null;
    // 닫히는 애니메이션(기존 160ms) 뒤에 제거
    setTimeout(function () { setOpts(null); }, 160);
    if (resolve) resolve(!!result);
  }, []);

  // 열린 직후: 애니메이션 클래스 · 확인 버튼 포커스 · 키보드(ESC/Enter)
  useEffect(function () {
    if (!opts) return undefined;
    const raf = requestAnimationFrame(function () { setVisible(true); });
    const focus = setTimeout(function () { if (okRef.current) okRef.current.focus(); }, 30);
    function onKey(e) {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter') close(true);
    }
    document.addEventListener('keydown', onKey);
    return function () {
      cancelAnimationFrame(raf);
      clearTimeout(focus);
      document.removeEventListener('keydown', onKey);
    };
  }, [opts, close]);

  const danger = opts && opts.danger !== false;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {opts && (
        <div
          className={'fd-confirm-backdrop' + (visible ? ' show' : '')}
          role="dialog"
          aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) close(false); }}
        >
          <div className="fd-confirm">
            <div className="fd-confirm-head">
              <div className="fd-confirm-title">{opts.title || '확인'}</div>
            </div>
            {/* white-space: pre-line 으로 \n 줄바꿈 표시 (기존은 <br> 치환) */}
            <div className="fd-confirm-body" style={{ whiteSpace: 'pre-line' }}>
              {opts.message || '정말로 삭제하시겠습니까?'}
            </div>
            <div className="fd-confirm-actions">
              <button type="button" className="fd-btn fd-btn-ghost fd-btn-sm" onClick={() => close(false)}>
                {opts.cancelText || '취소'}
              </button>
              <button
                type="button"
                ref={okRef}
                className={'fd-btn fd-btn-sm ' + (danger ? 'fd-btn-danger' : 'fd-btn-primary')}
                onClick={() => close(true)}
              >
                {opts.okText || '확인'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm 은 ConfirmProvider 안에서만 사용할 수 있습니다.');
  return ctx;
}
