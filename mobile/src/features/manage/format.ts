// 관리 화면에서 함께 쓰는 표기 함수.
import { AccessibilityInfo } from 'react-native';
import type { Share } from '@shared/domain/outcome';
import { isApiError } from '@/api/client';

/** "12,000" */
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR');
/** "12,000원" */
export const won = (n: number) => `${num(n)}원`;
/** 값이 없으면 "–" */
export const numOrDash = (n: number | null | undefined) => (n == null ? '–' : num(n));
/** "+12%" · "-3.5%" · 없으면 "비교 불가" */
export const signedPct = (v: number | null) => (v == null ? '비교 불가' : `${v > 0 ? '+' : ''}${v}%`);

/** 차트 막대 위에 적는 짧은 수: 26,333 → "2.6만", 151 → "151" */
export function compactNum(n: number): string {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}만`;
  return Number.isInteger(n) ? num(n) : n.toFixed(1);
}

// 성과의 비율은 서버가 준 값만 쓴다(응답 20건 이상일 때만 rate가 있다). 앱에서 비율을 계산하지 않는다.
export function shareValue(s: Share): string {
  if (s.n === 0) return '응답 없음';
  return s.rate ? `${s.rate.pct}%` : `${s.k}/${s.n}건`;
}
export function shareSub(s: Share): string | undefined {
  if (s.n === 0) return undefined;
  return s.rate ? `범위 ${s.rate.low}~${s.rate.high}% · 응답 ${s.n}건` : undefined;
}
export function shareLine(s: Share): string {
  if (s.n === 0) return '응답 없음';
  return s.rate ? `${s.rate.pct}% (범위 ${s.rate.low}~${s.rate.high}%, 응답 ${s.n}건)` : `${s.k}/${s.n}건`;
}

/** 화면에 보일 오류 문장. 서버가 준 문장(403의 승인 대기 안내 등)은 그대로 보인다. */
export function errorText(e: unknown, fallback = '요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.'): string {
  if (isApiError(e)) {
    if (e.isOffline) return '서버에 연결하지 못했어요. 통신 상태를 확인하고 다시 시도해 주세요.';
    if (e.hasServerMessage) return e.message;
  }
  return fallback;
}

export function fieldErrorsOf(e: unknown): Record<string, string> {
  return isApiError(e) && e.fieldErrors ? e.fieldErrors : {};
}

/** 화면 낭독기에 결과를 알린다(오류, 저장 완료). */
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}

/** 입력 칸의 글자를 숫자로. 비었으면 null, 숫자가 아니면 그 글자를 그대로 돌려줘 서버의 검증 문구를 받게 한다 */
export function numberOrRaw(text: string): number | string | null {
  const t = text.trim().replace(/,/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : t;
}
