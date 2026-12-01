// 페이지·서버 액션에서 쓰는 접근 제어 도우미.

import { redirect } from 'next/navigation';
import type { RoleKey } from '../domain/permissions';
import { getCurrentUser, type SessionUser } from './session';

/** 로그인하지 않았으면 로그인 화면으로 보낸다. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`);
  return user;
}

/** 역할이 맞지 않으면 안내 화면으로 보낸다. 정지 계정은 어떤 역할 화면에도 들어갈 수 없다. */
export async function requireRole(roles: RoleKey[], nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.status === 'SUSPENDED' || !roles.includes(user.role)) redirect('/forbidden');
  return user;
}

/** 서버 액션용: 리다이렉트 대신 null을 돌려준다. */
export async function actorOrNull(): Promise<SessionUser | null> {
  return getCurrentUser();
}
