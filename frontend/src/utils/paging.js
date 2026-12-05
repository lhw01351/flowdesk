/**
 * 클라이언트 페이징 계산 (기존 fdPageSlice)
 * @returns {{ page, pages, total, size, start, items }}
 */
export function pageSlice(list, page, size) {
  const arr = list || [];
  const sz = size > 0 ? size : 15;
  const total = arr.length;
  const pages = Math.max(1, Math.ceil(total / sz) || 1);
  const p = Math.min(Math.max(1, page || 1), pages);
  const start = (p - 1) * sz;
  return { page: p, pages, total, size: sz, start, items: arr.slice(start, start + sz) };
}
