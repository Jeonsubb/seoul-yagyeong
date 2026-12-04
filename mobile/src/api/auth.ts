// 인증 API (docs/api.md의 "2. 인증").
//   POST /auth/login  → { token, expiresAt, user }
//   POST /auth/logout → 그 토큰의 세션만 지운다
//   GET  /me          → { user, operatorProfile, verifications, unreadNotifications }
import { api } from './client';

/** 서버의 역할 값. 화면의 이름은 OPERATOR 셀러, VENUE_MANAGER 호스트, ADMIN 운영자다. SPACE_PROVIDER(공간 제공자)는 2단계 기능이고 앱에는 화면이 없다 */
export type Role = 'OPERATOR' | 'VENUE_MANAGER' | 'SPACE_PROVIDER' | 'ADMIN';
/** PENDING: 호스트가 가입 뒤 승인을 기다리는 상태(조회는 되지만 자리를 등록할 수 없다) */
export type UserStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  organization: string | null;
  /** 예시(시드) 계정인가. 화면에 "예시 계정" 표시를 붙인다 */
  isSample: boolean;
}

export interface LoginResult {
  token: string;
  /** 토큰이 만료되는 시각(ISO). 발급부터 14일이고 쓴다고 늘어나지 않는다 */
  expiresAt?: string;
  user: SessionUser;
}

const ROLES: readonly string[] = ['OPERATOR', 'VENUE_MANAGER', 'SPACE_PROVIDER', 'ADMIN'];
const STATUSES: readonly string[] = ['ACTIVE', 'PENDING', 'SUSPENDED'];

/** 저장해 둔 사용자 정보나 서버 응답이 기대한 모양인지 확인한다. */
export function parseSessionUser(v: unknown): SessionUser | null {
  if (!v || typeof v !== 'object') return null;
  const u = v as Record<string, unknown>;
  if (typeof u.role !== 'string' || !ROLES.includes(u.role)) return null;
  if (typeof u.id !== 'string' || !u.id) return null;
  const email = typeof u.email === 'string' ? u.email : '';
  return {
    id: u.id,
    email,
    name: typeof u.name === 'string' && u.name ? u.name : email,
    role: u.role as Role,
    status: typeof u.status === 'string' && STATUSES.includes(u.status) ? (u.status as UserStatus) : 'ACTIVE',
    organization: typeof u.organization === 'string' && u.organization ? u.organization : null,
    isSample: u.isSample === true,
  };
}

export function login(email: string, password: string): Promise<LoginResult> {
  return api.post<LoginResult>('/auth/login', { email, password }, { auth: false });
}

/** 서버의 세션을 지운다. 실패해도 기기에서는 로그아웃한다(호출하는 쪽이 오류를 무시한다). */
export function logout(token: string): Promise<unknown> {
  return api.post('/auth/logout', undefined, { token, timeoutMs: 5000 });
}

/** 지금 토큰의 사용자. 토큰이 만료됐으면 401이고 클라이언트가 로그아웃 처리한다. */
export async function fetchMe(): Promise<SessionUser | null> {
  const data = await api.get<{ user?: unknown }>('/me');
  return parseSessionUser(data?.user);
}
