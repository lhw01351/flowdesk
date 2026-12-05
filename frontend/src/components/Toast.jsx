import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

/**
 * 하단 알림 메시지 (기존 cxToast)
 * 사용: const toast = useToast(); toast('저장됨');
 */
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [message, setMessage] = useState('');
  const [show, setShow] = useState(false);
  // 타이머 id 는 화면에 그릴 값이 아니므로 state 대신 ref 에 둔다
  const timerRef = useRef(null);

  const toast = useCallback(function (msg) {
    setMessage(msg || '');
    setShow(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(function () { setShow(false); }, 2200);
  }, []);

  // 화면을 떠날 때 남은 타이머 정리
  useEffect(function () {
    return function () { clearTimeout(timerRef.current); };
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className={'fd-toast' + (show ? ' show' : '')} role="status">{message}</div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast 는 ToastProvider 안에서만 사용할 수 있습니다.');
  return ctx;
}
