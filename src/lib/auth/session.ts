// 세션: 임의 토큰을 httpOnly 쿠키에 담고, DB에는 HMAC-SHA256 해시만 저장한다.
// 네이티브 앱은 같은 토큰을 쿠키 대신 `Authorization: Bearer <토큰>` 헤더로 보낸다(/api/v1/auth/login이 토큰을 돌려준다).
// 토큰 원문은 어디에도 저장하거나 기록하지 않는다.

import { createHmac, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { prisma } from '../db';
import { env } from '../env';

export const SESSION_COOKIE = 'bamjari_session';
const SESSION_DAYS = 14;

function hashToken(token: string): string {
  return createHmac('sha256', env.sessionSecret).update(token).digest('hex');
}

/** 세션을 만들고 토큰 원문을 돌려준다. 쿠키는 건드리지 않는다(앱은 이 토큰을 Bearer 헤더로 보낸다). */
export async function issueSession(userId: string, userAgent?: string | null): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt, userAgent: userAgent?.slice(0, 200) ?? null },
  });
  return { token, expiresAt };
}

export async function createSession(userId: string, userAgent?: string | null) {
  const { token, expiresAt } = await issueSession(userId, userAgent);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: 'OPERATOR' | 'VENUE_MANAGER' | 'SPACE_PROVIDER' | 'ADMIN';
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
  organization: string | null;
  isSample: boolean;
}

/** 인증 수단. bearer: Authorization 헤더, cookie: 세션 쿠키 */
export type AuthVia = 'bearer' | 'cookie';

/**
 * 요청에 실린 세션 토큰과 그 출처.
 * Authorization: Bearer 헤더가 있으면 그것만 본다(틀린 토큰이어도 쿠키로 넘어가지 않는다).
 * 헤더는 브라우저가 저절로 붙이지 않으므로 이 경우에는 같은 출처 확인이 필요 없고,
 * 쿠키로 인증된 요청만 CSRF 확인 대상이 된다.
 */
export const getSessionToken = cache(async (): Promise<{ token: string | null; via: AuthVia }> => {
  const auth = (await headers()).get('authorization');
  if (auth && /^bearer\s/i.test(auth)) {
    const token = auth.replace(/^bearer\s+/i, '').trim();
    return { token: token || null, via: 'bearer' };
  }
  return { token: (await cookies()).get(SESSION_COOKIE)?.value ?? null, via: 'cookie' };
});

/** 현재 요청의 세션을 지운다(로그아웃). Bearer 토큰이면 그 세션만, 쿠키면 쿠키까지 지운다. */
export async function revokeCurrentSession() {
  const { token, via } = await getSessionToken();
  if (via === 'cookie') return destroySession();
  if (token && token.length <= 200) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** 현재 로그인한 사용자. 요청 한 번 안에서는 결과를 재사용한다. 쿠키와 Bearer 토큰을 모두 받는다. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const { token } = await getSessionToken();
  if (!token || token.length > 200) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: { id: true, email: true, name: true, role: true, status: true, organization: true, isSample: true },
      },
    },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return session.user;
});

/** 만료된 세션 정리 (수집기가 주기적으로 호출) */
export async function purgeExpiredSessions() {
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
