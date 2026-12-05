import { useEffect, useState } from 'react';
import { apiFetch } from '@/api/client';
import { useAuth } from '@/features/auth/AuthContext';
import { loadText, saveText } from '@/utils/storage';

/**
 * '대상 사용자' 선택 상태 (기존 fdMountUserPicker)
 * - 권한 01 만 다른 사용자의 데이터를 볼 수 있다. 그 외에는 항상 본인.
 * @param storageKey 마지막 선택 저장 키 (기존 화면과 동일)
 * @param usersPath  선택 가능한 사용자 목록 API (예: '/inbody/users')
 * @returns {{ owner, setOwner, users, canPick, ready }}
 */
export default function useOwner(storageKey, usersPath) {
  const { me, isManager } = useAuth();
  const [owner, setOwnerState] = useState(me.username);
  const [users, setUsers] = useState([]);
  // ready: 대상 사용자가 정해졌는지. 정해지기 전에 목록을 불러오면 본인 데이터가 잠깐 보이므로 기다린다
  const [ready, setReady] = useState(!isManager);

  useEffect(function () {
    if (!isManager) {
      saveText(storageKey, null);
      return undefined;
    }
    // cancelled: 응답 전에 화면을 떠나면 state 를 건드리지 않기 위한 표시
    let cancelled = false;
    apiFetch(usersPath)
      .then(function (list) {
        if (cancelled) return;
        const arr = Array.isArray(list) ? list : [];
        const saved = loadText(storageKey, '');
        setUsers(arr);
        setOwnerState(arr.some((u) => u.username === saved) ? saved : me.username);
      })
      .catch(function () { /* 목록 실패 시 본인으로 진행 */ })
      .finally(function () { if (!cancelled) setReady(true); });
    return function () { cancelled = true; };
  }, [isManager, storageKey, usersPath, me.username]);

  function setOwner(username) {
    setOwnerState(username);
    saveText(storageKey, username);
  }

  return { owner, setOwner, users, canPick: isManager, ready };
}

/** API 경로에 ?user= 붙이기. 본인이면 붙이지 않음 (기존 fdWithOwner) */
export function withOwner(path, owner, me) {
  if (!owner || !me || owner === me.username || me.authCd !== '01') return path;
  return path + (path.indexOf('?') >= 0 ? '&' : '?') + 'user=' + encodeURIComponent(owner);
}
