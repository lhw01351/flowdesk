import { userLabel } from '@/utils/format';

/**
 * 대상 사용자 콤보 (권한 01 에게만 보임)
 * @param ownerState useOwner() 반환값
 */
export default function UserPicker({ ownerState }) {
  const { owner, setOwner, users, canPick } = ownerState;
  if (!canPick || !users.length) return null;
  return (
    <div className="fd-toolbar" style={{ marginBottom: 8 }}>
      <span className="fd-control-label">대상 사용자</span>
      <select className="fd-user-select" value={owner} onChange={(e) => setOwner(e.target.value)}>
        {users.map((u) => <option key={u.username} value={u.username}>{userLabel(u)}</option>)}
      </select>
    </div>
  );
}
