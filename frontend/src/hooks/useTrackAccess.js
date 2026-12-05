import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { apiFetch } from '@/api/client';
import { getGeo } from '@/features/auth/geo';
import { menuKeyOfPath } from '@/routes/menuRoutes';

/**
 * 화면 접속 기록 (기존 cxTrackAccess)
 * - 주소가 바뀔 때마다 /api/access-logs 에 PAGE 이벤트를 남긴다.
 * - 같은 화면은 브라우저 탭(sessionStorage)당 한 번만 기록
 * - pagePath 는 기존 로그와 비교할 수 있도록 메뉴의 page 값(예: /remind.html)을 쓴다
 */
export default function useTrackAccess(menuList) {
  const location = useLocation();

  useEffect(function () {
    const key = menuKeyOfPath(location.pathname);
    if (!key) return;
    const item = (menuList || []).find((m) => m.key === key);
    const pagePath = item && item.page ? '/' + item.page : (key === 'home' ? '/home.html' : location.pathname);
    const menuNm = item ? item.name : (key === 'home' ? '홈' : undefined);
    track(pagePath, menuNm);
  }, [location.pathname, menuList]);
}

async function track(pagePath, menuNm) {
  const storeKey = 'fd-access-tracked:' + pagePath;
  try {
    if (sessionStorage.getItem(storeKey)) return;
    // 위치 조회(최대 4초)를 기다리는 동안 중복 호출되지 않게 먼저 표시
    sessionStorage.setItem(storeKey, '1');
    const geo = await getGeo();
    await apiFetch('/access-logs', { method: 'POST', body: { eventType: 'PAGE', pagePath, menuNm, ...geo } });
  } catch (e) {
    // 기록 실패는 화면 사용에 영향 없도록 무시. 다음 접속 때 다시 시도
    try { sessionStorage.removeItem(storeKey); } catch (e2) {}
  }
}
