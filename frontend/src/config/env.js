/**
 * 실행 위치(경로) 계산
 * - 빌드 설정(vite.config.js)의 base 값이 import.meta.env.BASE_URL 로 들어온다.
 *   Tomcat: '/flowdesk/app/'  · 개발 서버/로컬 내장 실행: '/app/'
 * - 기존 app-shell.js 의 BASE(context path) 계산을 React 쪽에서 한 번만 하도록 모은 파일
 */

/** React 화면 기준 경로 (끝 '/' 제외). 라우터 basename 으로 사용 */
export const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** 서버 context path. '/flowdesk' 또는 '' */
export const CONTEXT_PATH = APP_BASE.replace(/\/app$/, '');

/** REST API 기준 경로 */
export const API_BASE = CONTEXT_PATH + '/api';

/** 아직 React로 옮기지 않은 기존 화면 주소 (예: legacyUrl('index.html')) */
export function legacyUrl(page) {
  return CONTEXT_PATH + '/' + page;
}
