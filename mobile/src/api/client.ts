// API 클라이언트. Next.js 서버의 JSON API(/api/v1/*)를 부른다. 엔드포인트 목록과 응답 모양은 저장소 루트의 docs/api.md에 있다.
// 경로는 docs/api.md와 같이 /api/v1을 뺀 부분만 적는다. '/api/'로 시작하는 경로(/api/health)는 그대로 쓴다.
//
//   const data = await api.get<{ slots: Slot[] }>('/slots', { query: { gu: '마포구' } });   → GET {서버}/api/v1/slots?gu=마포구
//   await api.post(`/slots/${id}/applications`, { message: '…' });
//
// - 응답은 { ok: true, data } 또는 { ok: false, message, fieldErrors? } 모양이다. 성공이면 data만 돌려주고, 실패면 ApiError를 던진다.
// - 로그인 토큰이 있으면 Authorization: Bearer <token>을 붙인다.
// - 토큰을 붙여 보낸 요청이 401이면 토큰이 만료된 것이므로 로그아웃 처리한다(AuthProvider가 등록한 onUnauthorized).
// - 화면 언어를 Accept-Language로 보낸다(서버가 시민용 메시지를 그 언어로 돌려줄 수 있게).

import { languageStore } from '@/stores/language';

/**
 * 서버 주소. EXPO_PUBLIC_API_URL로 바꾼다(mobile/.env). 기본값은 http://localhost:3000 이다.
 * iOS 시뮬레이터의 localhost는 Mac과 같지만, 실제 휴대폰에서는 Mac의 LAN 주소(예: http://192.168.0.12:3000)를,
 * Android 에뮬레이터에서는 http://10.0.2.2:3000 을 적어야 한다.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

const DEFAULT_TIMEOUT_MS = 15000;

export type ApiErrorKind =
  /** 서버가 오류 응답을 돌려줌(4xx, 5xx 또는 ok: false) */
  | 'http'
  /** 서버에 닿지 못함(꺼져 있음, 주소가 틀림, 통신 끊김) */
  | 'network'
  | 'timeout'
  /** 응답이 약속한 모양이 아님(JSON이 아니거나 ok 필드가 없음). API가 아직 없는 경로도 여기에 해당한다 */
  | 'invalid';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP 상태 코드. 서버에 닿지 못했으면 0 */
  readonly status: number;
  /** 입력 칸별 오류: { email: '이메일 형식이 아니에요' } */
  readonly fieldErrors?: Record<string, string>;
  /** message가 서버가 준 문구인가. false면 'HTTP 404' 같은 기술적인 문구라 화면이 알맞은 안내로 바꿔 보여 준다 */
  readonly hasServerMessage: boolean;

  constructor(kind: ApiErrorKind, status: number, message: string, opts: { fieldErrors?: Record<string, string>; hasServerMessage?: boolean } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.fieldErrors = opts.fieldErrors;
    this.hasServerMessage = opts.hasServerMessage ?? false;
  }

  /** 서버에 닿지 못했는가(재시도 안내를 보여 줄 때) */
  get isOffline(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }
  /** 그 경로가 서버에 없는가(API가 아직 배포되지 않았을 때) */
  get isNotFound(): boolean {
    return this.status === 404;
  }
  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

// ── 로그인 토큰 ── AuthProvider가 넣고 뺀다. 화면에서는 직접 건드리지 않는다.

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

/** 토큰이 만료돼 401을 받았을 때 부를 함수(로그아웃). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

// ── 요청 ──

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON으로 보낼 값. FormData를 넘기면 multipart로 보낸다(사진 올리기) */
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** false면 토큰을 붙이지 않는다(로그인 요청) */
  auth?: boolean;
  /** 지금 로그인 토큰 대신 이 토큰을 붙인다(로그아웃 요청 전용) */
  token?: string;
  /** true면 { ok, data } 봉투를 풀지 않고 받은 JSON을 그대로 돌려준다(/api/health처럼 봉투가 없는 경로) */
  raw?: boolean;
}

/** JSON API의 공통 앞부분. 경로에 이 부분을 적지 않는다 */
export const API_PREFIX = '/api/v1';

export function apiUrl(path: string, query?: QueryParams): string {
  const abs = path.startsWith('/') ? path : `/${path}`;
  const base = /^https?:\/\//.test(path) ? path : `${API_URL}${abs.startsWith('/api/') ? '' : API_PREFIX}${abs}`;
  if (!query) return base;
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return qs ? `${base}${base.includes('?') ? '&' : '?'}${qs}` : base;
}

function fieldErrorsOf(v: unknown): Record<string, string> | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [k, msg] of Object.entries(v as Record<string, unknown>)) {
    if (typeof msg === 'string') out[k] = msg;
    else if (Array.isArray(msg) && typeof msg[0] === 'string') out[k] = msg[0];
  }
  return Object.keys(out).length ? out : undefined;
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal, timeoutMs = DEFAULT_TIMEOUT_MS, auth = true, raw = false } = opts;
  const token = auth ? (opts.token ?? authToken) : null;

  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': languageStore.get() };
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  // 시간 제한과 바깥에서 넘긴 취소 신호(화면을 떠날 때)를 하나로 묶는다
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort);
  }

  let res: Response;
  try {
    res = await fetch(apiUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    // 바깥에서 취소한 요청은 오류로 바꾸지 않고 그대로 넘긴다(TanStack Query가 알아서 무시한다)
    if (signal?.aborted && !timedOut) throw e;
    throw new ApiError(timedOut ? 'timeout' : 'network', 0, timedOut ? 'Request timed out' : 'Network request failed');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  let json: unknown = undefined;
  let parsed = false;
  if (res.status !== 204) {
    try {
      json = await res.json();
      parsed = true;
    } catch {
      parsed = false;
    }
  }

  const envelope = parsed && json && typeof json === 'object' ? (json as { ok?: unknown; data?: unknown; message?: unknown; fieldErrors?: unknown }) : null;
  const serverMessage = envelope && typeof envelope.message === 'string' ? envelope.message : null;

  if (!res.ok || (envelope && envelope.ok === false && !raw)) {
    if (res.status === 401 && token && token === authToken) onUnauthorized?.();
    // 서버가 메시지를 주지 않았으면(HTML 404 등) 상태 코드만 남긴다. 화면이 kind·status를 보고 알맞은 문구를 고른다
    throw new ApiError('http', res.status, serverMessage ?? `HTTP ${res.status}`, {
      fieldErrors: fieldErrorsOf(envelope?.fieldErrors),
      hasServerMessage: serverMessage !== null,
    });
  }

  if (raw) return json as T;
  if (res.status === 204) return undefined as T;
  if (!envelope || envelope.ok !== true) throw new ApiError('invalid', res.status, 'Unexpected response');
  return envelope.data as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...opts, method: 'DELETE' }),
};
