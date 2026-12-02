import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onUnauthorized } from '@/api/client';
import * as authApi from './authApi';

/**
 * 로그인 사용자 정보를 앱 전체에서 공유 (기존 window.FD_USER 역할)
 *
 * [React 개념] Context
 * - props 로 한 단계씩 넘기지 않고, Provider 아래 어느 컴포넌트에서나 useAuth() 로 꺼내 쓴다.
 * - me 가 바뀌면 이를 쓰는 컴포넌트가 자동으로 다시 그려진다.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // me: 로그인 사용자 (/api/auth/me 응답). null 이면 미로그인
  const [me, setMe] = useState(null);
  // loading: 첫 세션 확인 중인지. 확인 전에 로그인 화면으로 튕기지 않게 하기 위함
  const [loading, setLoading] = useState(true);

  /** 서버 세션으로 사용자 정보 다시 읽기 */
  const refresh = useCallback(async function () {
    try {
      const data = await authApi.fetchMe();
      setMe(data);
      return data;
    } catch (e) {
      setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /** 로그인 후 사용자 정보 반영 */
  const login = useCallback(async function (form) {
    await authApi.login(form);
    // 로그인 응답에는 세션 남은 시간·아바타가 없어서 /me 로 한 번 더 읽는다
    return refresh();
  }, [refresh]);

  /** 로그아웃 (서버 실패해도 화면은 로그아웃 처리) */
  const logout = useCallback(async function () {
    try {
      await authApi.logout();
    } catch (e) {
      // 이미 세션이 끊긴 경우 등은 무시
    }
    setMe(null);
  }, []);

  // [React 개념] useEffect: 화면이 처음 그려진 뒤 한 번 실행 (의존성 배열 [])
  useEffect(function () {
    refresh();
  }, [refresh]);

  // 다른 API 에서 401 이 오면 세션이 끊긴 것 → me 를 비워서 로그인 화면으로 보낸다
  useEffect(function () {
    return onUnauthorized(function () { setMe(null); });
  }, []);

  // value 객체를 매번 새로 만들지 않도록 useMemo (불필요한 다시 그리기 방지)
  const value = useMemo(function () {
    return { me, loading, refresh, login, logout, isManager: !!me && me.authCd === '01' };
  }, [me, loading, refresh, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** 로그인 정보 꺼내기: const { me, logout } = useAuth(); */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth 는 AuthProvider 안에서만 사용할 수 있습니다.');
  }
  return ctx;
}
