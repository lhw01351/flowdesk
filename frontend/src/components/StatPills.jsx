import './StatPills.css';

/**
 * 숫자 요약 알약 줄 (기존 access.html · chat-files.html 의 .stat-pills)
 * @param items [[라벨, 값], ...]
 */
export default function StatPills({ items }) {
  return (
    <div className="stat-pills">
      {items.map(([label, value]) => (
        <span key={label} className="stat-pill">{label}<strong>{value}</strong></span>
      ))}
    </div>
  );
}
