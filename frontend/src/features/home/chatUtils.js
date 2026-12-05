import { CONTEXT_PATH } from '@/config/env';

/** 채팅 화면용 작은 함수들 (기존 home.html 그대로) */

/** 서버 경로 → context path 붙인 주소 (외부 http 주소는 그대로) */
export function chatAssetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return CONTEXT_PATH + path;
}

export function isImageAtt(a) {
  const ct = String((a && a.contentType) || '').toLowerCase();
  const n = String((a && (a.originalName || a.name)) || '').toLowerCase();
  const u = String((a && (a.url || a.externalUrl)) || '').toLowerCase();
  const re = /\.(png|jpe?g|gif|webp|bmp)(\?|#|$)/i;
  return ct.indexOf('image/') === 0 || re.test(n) || re.test(u);
}

export function isImageUrl(u) {
  return /^https?:\/\/\S+\.(png|jpe?g|gif|webp|bmp)(\?\S*)?$/i.test(String(u || '').trim());
}

/** 본문 속 이미지 주소들 */
export function extractImageUrls(text) {
  const m = String(text || '').match(/https?:\/\/[^\s<>"']+\.(?:png|jpe?g|gif|webp|bmp)(?:\?[^\s<>"']*)?/gi);
  return m || [];
}

export function fileNameFromUrl(u) {
  try {
    const parts = String(u).split('?')[0].split('/');
    return decodeURIComponent(parts[parts.length - 1] || 'image');
  } catch (e) {
    return 'image';
  }
}
