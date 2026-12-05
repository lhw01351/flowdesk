/**
 * localStorage 읽기/쓰기 (사생활 보호 모드 등에서 예외가 나도 화면은 계속 동작하도록 감쌈)
 */

/** JSON 읽기. 없거나 깨져 있으면 fallback */
export function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

/** JSON 저장 */
export function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

/** 문자열 읽기 */
export function loadText(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

/** 문자열 저장 (null 이면 삭제) */
export function saveText(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (e) {}
}
