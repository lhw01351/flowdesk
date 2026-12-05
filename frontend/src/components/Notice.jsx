import './Notice.css';

/**
 * 폼 아래 결과 메시지 (기존 users/menus 화면의 .err / .ok-msg)
 * @param type 'error' | 'ok'
 */
export default function Notice({ type = 'error', children }) {
  if (!children) return null;
  return <div className={'fd-notice ' + (type === 'ok' ? 'fd-notice-ok' : 'fd-notice-err')}>{children}</div>;
}
