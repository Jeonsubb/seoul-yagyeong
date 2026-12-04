// JSON API(/api/v1) 공통: 응답 봉투, 오류 변환, 인증·권한 확인, 요청 제한, 본문 검증.
// 라우트 핸들러는 여기의 도우미로 요청을 확인한 뒤 서비스(src/lib/services)를 부르고 결과를 그대로 돌려준다.
//
//   성공  { "ok": true, "data": ... }
//   실패  { "ok": false, "message": "...", "fieldErrors": { ... }? }   + 상태 코드
//
// 토큰과 요청 헤더는 기록하지 않는다. 예상하지 못한 오류만 서버 로그에 남긴다.

import { NextResponse, type NextRequest } from 'next/server';
import type { z } from 'zod';
import { getCurrentUser, getSessionToken, type SessionUser } from '../auth/session';
import { placeKindFor, type Flags, type PlaceKindKey, type RoleKey } from '../domain/permissions';
import { env } from '../env';
import { getFlags } from '../flags';
import { resolveLocale, type Locale } from '../i18n/config';
import { clientIp, hit, limitOrMessage, LIMITS } from '../rate-limit';
import { ServiceError } from '../services/slots';
import { UploadError } from '../upload';
import { parseJson } from '../validation';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** 라우트 핸들러 안에서 던지는 오류. 상태 코드와 사용자에게 보여 줄 말을 담는다. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors?: Record<string, string>,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status, headers: NO_STORE });
}

export function fail(status: number, message: string, fieldErrors?: Record<string, string>, headers?: Record<string, string>) {
  return NextResponse.json({ ok: false, message, ...(fieldErrors ? { fieldErrors } : {}) }, { status, headers: { ...NO_STORE, ...headers } });
}

export const notFound = (message = '찾을 수 없어요.') => new ApiError(404, message);

function errorResponse(e: unknown) {
  if (e instanceof ApiError) return fail(e.status, e.message, e.fieldErrors, e.headers);
  if (e instanceof ServiceError) return fail(e.status, e.message, e.fieldErrors);
  if (e instanceof UploadError) return fail(400, e.message);
  console.error('[api]', e);
  return fail(500, '처리 중 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.');
}

/**
 * 라우트 핸들러 감싸기. 돌려준 값은 성공 봉투에 담고, 던진 오류는 실패 봉투로 바꾼다.
 * Response를 직접 돌려주면(파일 등) 그대로 내보낸다.
 */
export function api<P = Record<string, never>>(fn: (req: NextRequest, params: P) => Promise<unknown>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }): Promise<Response> => {
    try {
      const data = await fn(req, await ctx.params);
      return data instanceof Response ? data : ok(data);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

// ── 인증과 권한 ──

/** 요청이 같은 출처에서 왔는지 확인한다(쿠키 인증을 쓰는 변경 요청의 CSRF 방지). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    return o.host === host || origin === env.appUrl;
  } catch {
    return false;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * 세션 쿠키가 실린 변경 요청은 같은 출처에서 온 것만 받는다(CSRF 방지).
 * Authorization: Bearer 헤더를 쓰는 요청과 쿠키가 없는 요청은 브라우저가 저절로 붙이는 자격이 없으므로 확인하지 않는다.
 * 세션이 유효한지 보기 전에 부른다(다른 출처의 요청에는 로그인 상태를 알려 주지 않는다).
 */
export async function assertTrustedOrigin(req: NextRequest) {
  if (SAFE_METHODS.has(req.method)) return;
  const { token, via } = await getSessionToken();
  if (via === 'cookie' && token && !sameOrigin(req)) throw new ApiError(403, '허용되지 않은 요청이에요.');
}

/** 로그인한 사용자. 없으면 401. */
export async function requireUser(req: NextRequest): Promise<SessionUser> {
  await assertTrustedOrigin(req);
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, '로그인이 필요해요.');
  return user;
}

/** 로그인하지 않아도 되는 조회용: 로그인했으면 사용자, 아니면 null. */
export async function optionalUser(): Promise<SessionUser | null> {
  return getCurrentUser();
}

/** 역할이 맞지 않으면 403. 정지 계정은 어떤 역할 기능도 쓸 수 없다(웹의 requireRole과 같다). */
export async function requireRole(req: NextRequest, roles: RoleKey[]): Promise<SessionUser> {
  const user = await requireUser(req);
  if (user.status === 'SUSPENDED' || !roles.includes(user.role)) throw new ApiError(403, '권한이 없어요.');
  return user;
}

export const MANAGE_ROLES: RoleKey[] = ['VENUE_MANAGER', 'SPACE_PROVIDER', 'ADMIN'];

/** 자리를 관리하는 역할(호스트, 공간 제공자, 운영자). 웹의 requireManager와 같은 조건이다. */
export async function requireManager(req: NextRequest): Promise<{ user: SessionUser; flags: Flags; kind: PlaceKindKey }> {
  const user = await requireRole(req, MANAGE_ROLES);
  const flags = getFlags();
  if (user.role === 'SPACE_PROVIDER' && !flags.privateSpaces) throw new ApiError(403, '민간 공간 기능은 준비 중이에요.');
  return { user, flags, kind: placeKindFor(user.role) ?? 'HUB' };
}

// ── 요청 제한 ──

/** 웹의 서버 액션과 같은 이름·같은 키로 센다. 넘으면 429. */
export async function limit(name: keyof typeof LIMITS, extraKey = '') {
  const message = await limitOrMessage(name, extraKey);
  if (message) throw new ApiError(429, message);
}

/** 로그인 없이 부르는 조회: IP 기준(기존 /api/events와 같은 키). 넘으면 429와 Retry-After. */
export async function limitPublicRead() {
  const r = hit(`api:${await clientIp()}`, LIMITS.api.limit, LIMITS.api.windowMs);
  if (!r.ok) throw new ApiError(429, `요청이 너무 많아요. ${r.retryAfterSec}초 뒤에 다시 시도해 주세요.`, undefined, { 'Retry-After': String(r.retryAfterSec) });
}

// ── 본문 ──

const MAX_JSON_BYTES = 64 * 1024;

/** JSON 본문을 읽는다. 본문이 없으면 빈 객체로 본다. */
export async function readJson(req: NextRequest): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? '0') > MAX_JSON_BYTES) throw new ApiError(413, '요청이 너무 커요.');
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new ApiError(413, '요청이 너무 커요.');
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, 'JSON 형식을 확인해 주세요.');
  }
}

/** 폼과 같은 zod 스키마로 JSON 본문을 검증한다. 맞지 않으면 400과 항목별 오류. */
export function validate<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const parsed = parseJson(schema, body);
  if (!parsed.ok) throw new ApiError(400, parsed.state.message ?? '입력한 내용을 다시 확인해 주세요.', parsed.state.fieldErrors);
  return parsed.data;
}

/** 본문의 선택 문자열 항목: 다듬고 길이를 자른다. 비어 있으면 null. */
export function optionalString(body: unknown, key: string, max: number): string | null {
  const v = body && typeof body === 'object' ? (body as Record<string, unknown>)[key] : undefined;
  return typeof v === 'string' ? v.trim().slice(0, max) || null : null;
}

/** 시민이 보는 오류 문구의 언어. Accept-Language의 첫 언어를 본다(ko·en·ja, 그 밖에는 한국어). */
export function requestLocale(req: NextRequest): Locale {
  return resolveLocale((req.headers.get('accept-language') ?? '').trim().slice(0, 2).toLowerCase());
}
