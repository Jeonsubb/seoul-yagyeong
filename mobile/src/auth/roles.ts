// 역할별 앱. 로그인한 사용자의 역할이 어느 탭 묶음(src/app의 경로 그룹)을 보여 줄지 정한다.
//
//   시민(로그인 안 함) → (citizen)   셀러(OPERATOR) → (seller)   호스트(VENUE_MANAGER) → (host)
//   운영자(ADMIN)·공간 제공자(SPACE_PROVIDER) → (ops)
//
// 뿌리 _layout.tsx가 이 값으로 Stack.Protected의 guard를 정한다. 지금 역할의 묶음 하나만 열리고,
// 닫힌 묶음으로 가려 하면 지금 역할의 첫 화면(ROLE_HOME)으로 바뀐다.
// 역할 값(OPERATOR 등)은 서버와 같다. 화면에 적는 이름은 i18n의 m.role.*에 있다.
import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import type { SessionUser } from '@/api/auth';
import { useAuth } from './AuthProvider';

export type AppRole = 'citizen' | 'seller' | 'host' | 'ops';

export function appRoleOf(user: Pick<SessionUser, 'role'> | null): AppRole {
  if (!user) return 'citizen';
  switch (user.role) {
    case 'OPERATOR':
      return 'seller';
    case 'VENUE_MANAGER':
      return 'host';
    case 'ADMIN':
    case 'SPACE_PROVIDER':
      return 'ops';
  }
}

/**
 * 역할마다 첫 화면. 네 묶음이 모두 주소 /를 쓰므로 묶음 이름까지 적어야 원하는 묶음으로 간다.
 * 탭으로 갈 때도 같다: '/(seller)/slots', '/(host)/places'.
 */
export const ROLE_HOME = {
  citizen: '/(citizen)',
  seller: '/(seller)',
  host: '/(host)',
  ops: '/(ops)',
} as const satisfies Record<AppRole, Href>;

/** 경로의 첫 칸(useSegments()[0])이 역할 묶음이면 그 역할 */
export function roleOfSegment(segment: string | undefined): AppRole | null {
  const found = (Object.keys(ROLE_HOME) as AppRole[]).find((r) => segment === `(${r})`);
  return found ?? null;
}

export function useAppRole(): AppRole {
  const { user } = useAuth();
  return appRoleOf(user);
}

/** 지금 역할의 첫 화면. 탭 안에서 첫 탭으로 갈 때(상단 바의 브랜드) router.navigate에 넘긴다 */
export function useRoleHome(): Href {
  return ROLE_HOME[useAppRole()];
}

/**
 * 탭 밖의 화면에서 역할의 첫 탭으로 돌아간다("홈으로", 뒤로 갈 곳이 없는 화면의 뒤로 가기).
 * 탭 묶음이 Stack에 있으면 그 위의 화면을 모두 걷고 첫 탭을 연다. 없으면(로그인·가입 직후, 앱 링크로 연 화면)
 * 지금 화면을 그 묶음으로 바꾼다(router.dismissTo의 동작).
 *
 *   const goHome = useGoHome();
 *   goHome();            // 지금 역할
 *   goHome('seller');    // 방금 로그인한 역할처럼, 아직 화면에 반영되지 않은 역할
 */
export function useGoHome(): (role?: AppRole) => void {
  const router = useRouter();
  const current = useAppRole();
  return useCallback((role?: AppRole) => router.dismissTo(ROLE_HOME[role ?? current]), [router, current]);
}
