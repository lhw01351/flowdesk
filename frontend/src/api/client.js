import { API_BASE } from '@/config/env';

/**
 * 공통 API 호출 (기존 app-shell.js 의 cxApiFetch 역할)
 * - 세션 쿠키를 같이 보내고(credentials), JSON 을 주고받는다.
 * - 실패하면 ApiError 를 던져서 화면에서 try/catch 로 메시지를 보여줄 수 있게 한다.
 * - 401(미로그인)·403(권한 없음) 처리는 화면 이동이 필요하므로 여기서 하지 않고
 *   onUnauthorized 로 등록한 함수(AuthContext)에 맡긴다.
 */

/** 서버가 실패를 돌려줬을 때 쓰는 에러. status 로 401/403 등을 구분 */
export class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

// 401 이 오면 호출할 함수 (AuthContext 가 등록)
let unauthorizedHandler = null;

/** 401 처리 함수 등록. 반환값을 호출하면 해제 */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
  return function () {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

/**
 * API 요청
 * @param {string} path '/auth/me' 처럼 /api 뒤 경로
 * @param {{ method?: string, body?: any, headers?: object, skipAuthRedirect?: boolean }} options
 * @returns {Promise<any>} 응답 JSON (본문이 없으면 null)
 */
export async function apiFetch(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuthRedirect = false } = options;

  const init = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...headers }
  };
  // 객체는 JSON 으로, FormData(파일 업로드)는 그대로 보낸다
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const res = await fetch(API_BASE + path, init);
  const data = await readBody(res);

  if (!res.ok || (data && data.ok === false)) {
    const message = (data && data.message) || '요청 처리 중 오류가 발생했습니다. (' + res.status + ')';
    if (res.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(res.status, message, data);
  }
  return data;
}

/** 응답 본문 읽기. JSON 이 아니거나 비어 있으면 null */
async function readBody(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}
