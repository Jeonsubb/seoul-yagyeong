// 가입 API (docs/api.md의 "POST /auth/signup"). 로그인·로그아웃·내 정보는 @/api/auth에 있다.
import type { SessionUser } from '@/api/auth';
import { api } from '@/api/client';

/** 앱에서 가입할 수 있는 역할(셀러, 호스트). 공간 제공자(2단계)와 운영자는 앱에 화면이 없다 */
export type SignupRole = 'OPERATOR' | 'VENUE_MANAGER';

export interface SignupInput {
  email: string;
  password: string;
  name: string;
  role: SignupRole;
  /** 상인회·기관 이름. 호스트는 필수다 */
  organization: string;
}

export interface SignupResult {
  token: string;
  expiresAt?: string;
  user: SessionUser;
}

/** 가입하면 서버가 바로 로그인된 토큰을 준다. 셀러는 ACTIVE, 호스트는 PENDING(승인 대기)으로 만들어진다. */
export function signup(input: SignupInput): Promise<SignupResult> {
  return api.post<SignupResult>(
    '/auth/signup',
    {
      email: input.email.trim(),
      password: input.password,
      name: input.name.trim(),
      role: input.role,
      organization: input.role === 'VENUE_MANAGER' ? input.organization.trim() : null,
    },
    { auth: false },
  );
}

/** 쓰지 않을 토큰의 세션을 서버에서 지운다(실패해도 14일 뒤에 만료된다). */
export function dropSession(token: string): Promise<unknown> {
  return api.post('/auth/logout', undefined, { token, timeoutMs: 5000 });
}
