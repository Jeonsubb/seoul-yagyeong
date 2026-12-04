// 로그인 상태. 토큰과 사용자 정보는 기기의 보안 저장소(iOS 키체인, Android Keystore)에 둔다.
//
//   const { user, status, signIn, signOut } = useAuth();
//   user?.role  →  'OPERATOR'(셀러) | 'VENUE_MANAGER'(호스트) | 'ADMIN'(운영자) | 'SPACE_PROVIDER'   (로그인하지 않았으면 user는 null)
//   역할로 어느 탭 묶음을 보일지는 ./roles.ts가 정한다.
//
// - signIn(email, password): 실패하면 ApiError를 던진다. 화면이 받아서 메시지를 보여 준다.
// - signOut(): 서버의 세션도 지운다(실패해도 기기에서는 로그아웃한다).
// - 토큰은 14일 뒤 만료된다. 만료돼 API가 401을 돌려주면 자동으로 로그아웃된다(api/client.ts).
// - 앱이 뜰 때 저장된 토큰으로 GET /me를 불러 사용자 정보(역할, 승인 상태)를 새로 받는다. 서버에 닿지 못하면 저장된 정보를 그대로 쓴다.
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchMe, login, logout, parseSessionUser, type SessionUser } from '@/api/auth';
import { ApiError, getAuthToken, setAuthToken, setUnauthorizedHandler } from '@/api/client';
import { queryClient } from '@/api/query';

const TOKEN_KEY = 'yagyeong.session.token';
const USER_KEY = 'yagyeong.session.user';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: AuthStatus;
  user: SessionUser | null;
  signIn(email: string, password: string): Promise<SessionUser>;
  signOut(): Promise<void>;
}

const AuthCtx = createContext<AuthValue | null>(null);

async function clearStored() {
  await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]).catch(() => undefined);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);

  const signOut = useCallback(async () => {
    const token = getAuthToken();
    // 토큰을 먼저 비워서, 아래 로그아웃 요청이 401이어도 다시 로그아웃 처리로 돌아오지 않게 한다
    setAuthToken(null);
    if (token) logout(token).catch(() => undefined);
    setUser(null);
    setStatus('signedOut');
    queryClient.clear();
    await clearStored();
  }, []);

  // 앱이 뜰 때 저장된 로그인 정보를 되살린다
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [token, rawUser] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(USER_KEY)]);
        const stored = token && rawUser ? parseSessionUser(JSON.parse(rawUser)) : null;
        if (!alive) return;
        if (token && stored) {
          setAuthToken(token);
          setUser(stored);
          setStatus('signedIn');
          // 저장된 정보로 먼저 화면을 띄우고, 서버의 최신 정보로 바꾼다. 토큰이 만료됐으면 401 처리로 로그아웃된다
          fetchMe()
            .then((fresh) => {
              if (!alive || !fresh || getAuthToken() !== token) return;
              setUser(fresh);
              SecureStore.setItemAsync(USER_KEY, JSON.stringify(fresh)).catch(() => undefined);
            })
            .catch(() => undefined);
          return;
        }
      } catch {
        // 읽지 못하면 로그인하지 않은 상태로 시작한다
      }
      if (alive) setStatus('signedOut');
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut());
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await login(email.trim(), password);
    const nextUser = parseSessionUser(result?.user);
    if (!nextUser || typeof result?.token !== 'string' || !result.token) throw new ApiError('invalid', 200, 'Unexpected login response');
    setAuthToken(result.token);
    queryClient.clear();
    setUser(nextUser);
    setStatus('signedIn');
    await Promise.all([SecureStore.setItemAsync(TOKEN_KEY, result.token), SecureStore.setItemAsync(USER_KEY, JSON.stringify(nextUser))]).catch(
      () => undefined, // 저장하지 못하면 이번 실행에서만 로그인 상태가 유지된다
    );
    return nextUser;
  }, []);

  const value = useMemo<AuthValue>(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있다');
  return v;
}
