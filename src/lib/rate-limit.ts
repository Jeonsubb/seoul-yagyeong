// 요청 제한: 프로세스 메모리 기반 고정 창(fixed window) 카운터.
// 앱 인스턴스가 여러 개면 인스턴스마다 따로 센다(README "알려진 한계" 참고).

import { headers } from 'next/headers';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

export interface RateResult {
  ok: boolean;
  retryAfterSec: number;
}

export function hit(key: string, limit: number, windowMs: number, now = Date.now()): RateResult {
  if (now - lastSweep > 60000) {
    lastSweep = now;
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  b.count += 1;
  if (b.count > limit) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfterSec: 0 };
}

export function resetRateLimits() {
  buckets.clear();
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return h.get('x-real-ip')?.slice(0, 64) ?? 'local';
}

// 심사장처럼 여러 사람이 같은 공인 IP를 쓰는 환경을 고려해, 로그인은 "IP+계정" 기준을 엄격하게,
// "IP 전체" 기준을 느슨하게 둔다(한 계정에 대한 비밀번호 대입은 막고, 정상 사용자는 막지 않도록).
export const LIMITS = {
  login: { limit: 10, windowMs: 5 * 60000 }, // IP + 이메일
  loginIp: { limit: 100, windowMs: 5 * 60000 }, // IP 전체
  signup: { limit: 20, windowMs: 30 * 60000 },
  apply: { limit: 20, windowMs: 60 * 60000 },
  write: { limit: 60, windowMs: 10 * 60000 },
  upload: { limit: 30, windowMs: 60 * 60000 },
  abuse: { limit: 10, windowMs: 60 * 60000 },
  // 방문 확인: 현장에서는 여러 사람이 같은 IP(공용 와이파이, 통신사 NAT)를 쓰므로 넉넉하게 둔다.
  // 과도한 요청을 막는 용도이고, 중복은 기기 값과 슬롯당 상한이 막는다.
  checkin: { limit: 300, windowMs: 10 * 60000 },
  api: { limit: 120, windowMs: 60000 },
} as const;

/**
 * IP(및 선택적 식별자) 기준 요청 제한. 초과하면 안내 문구를 돌려준다.
 * message를 넘기면 그 함수로 문구를 만든다(시민 화면의 언어에 맞출 때). 넘기지 않으면 한국어다.
 */
export async function limitOrMessage(name: keyof typeof LIMITS, extraKey = '', message?: (retryAfterSec: number) => string): Promise<string | null> {
  const ip = await clientIp();
  const { limit, windowMs } = LIMITS[name];
  const r = hit(`${name}:${ip}:${extraKey}`, limit, windowMs);
  if (r.ok) return null;
  return message ? message(r.retryAfterSec) : `요청이 너무 많아요. ${r.retryAfterSec}초 뒤에 다시 시도해 주세요.`;
}
