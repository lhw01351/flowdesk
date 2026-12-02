import { Link } from 'react-router-dom';

/** 등록되지 않은 주소 */
export default function NotFoundPage() {
  return (
    <div className="fd-content">
      <div className="fd-card">
        <div className="fd-card-title">페이지를 찾을 수 없습니다</div>
        <div className="fd-card-desc">주소를 다시 확인해주세요.</div>
        <Link to="/" className="fd-btn fd-btn-primary">홈으로</Link>
      </div>
    </div>
  );
}
