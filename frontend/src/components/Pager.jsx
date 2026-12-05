/**
 * 페이지 이동 버튼 (기존 fdRenderPager)
 * @param page   현재 페이지
 * @param pages  전체 페이지 수
 * @param total  전체 건수 (하단 'n–m / 전체' 표시)
 * @param size   페이지당 건수
 * @param onGo   (page) => void
 */
export default function Pager({ page, pages, total, size, onGo }) {
  if (!pages || pages <= 1) {
    return total > 0 ? <div className="fd-page-info">전체 {total}건</div> : null;
  }
  const cur = Math.min(Math.max(1, page || 1), pages);

  // 7쪽 이하면 모두, 넘으면 1 … 앞뒤 … 끝
  const nums = [];
  if (pages <= 7) {
    for (let i = 1; i <= pages; i++) nums.push(i);
  } else {
    nums.push(1);
    const left = Math.max(2, cur - 1);
    const right = Math.min(pages - 1, cur + 1);
    if (left > 2) nums.push('left-gap');
    for (let j = left; j <= right; j++) nums.push(j);
    if (right < pages - 1) nums.push('right-gap');
    nums.push(pages);
  }

  function go(n) {
    if (n !== cur && n >= 1 && n <= pages && onGo) onGo(n);
  }

  const fromN = (cur - 1) * size + 1;
  const toN = Math.min(cur * size, total);

  return (
    <>
      <div className="fd-pagination">
        <button type="button" className="fd-page-btn" disabled={cur === 1} onClick={() => go(1)}>«</button>
        <button type="button" className="fd-page-btn" disabled={cur === 1} onClick={() => go(cur - 1)}>‹</button>
        {nums.map((n) => (typeof n === 'string'
          ? <span key={n} className="fd-page-ellipsis">…</span>
          : (
            <button key={n} type="button" className={'fd-page-btn' + (n === cur ? ' active' : '')} onClick={() => go(n)}>
              {n}
            </button>
          )))}
        <button type="button" className="fd-page-btn" disabled={cur === pages} onClick={() => go(cur + 1)}>›</button>
        <button type="button" className="fd-page-btn" disabled={cur === pages} onClick={() => go(pages)}>»</button>
      </div>
      {total != null && size ? <div className="fd-page-info">{fromN}–{toN} / 전체 {total}건</div> : null}
    </>
  );
}
