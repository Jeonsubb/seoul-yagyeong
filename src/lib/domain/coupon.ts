// 골목 상점 쿠폰의 순수 규칙: 밤 도장(방문 확인) 한 번을 근처 참여 상점의 쿠폰 한 장으로 바꾼다.
// 쿠폰은 그 밤이 끝날 때까지(다음 날 6시) 쓸 수 있고, 가게 직원이 손님 화면에 가게 번호 4자리를 입력해 사용을 확인한다.

import { addDaysKst, fromKst, nightDayStr } from '../time';

export const SHOP_CATEGORIES = [
  { key: 'FOOD', label: '음식점' },
  { key: 'CAFE', label: '카페·디저트' },
  { key: 'BAR', label: '주점' },
  { key: 'GOODS', label: '소품·잡화' },
  { key: 'ETC', label: '기타' },
] as const;

export type ShopCategoryKey = (typeof SHOP_CATEGORIES)[number]['key'];
export const SHOP_CATEGORY_LABEL = Object.fromEntries(SHOP_CATEGORIES.map((c) => [c.key, c.label])) as Record<ShopCategoryKey, string>;

/** 쿠폰을 쓸 수 있는 마지막 시각: 발급한 밤의 다음 날 6시 */
export function couponExpiry(issuedAt: Date): Date {
  return fromKst(addDaysKst(nightDayStr(issuedAt), 1), '06:00')!;
}

export type CouponState = 'ACTIVE' | 'REDEEMED' | 'EXPIRED';

export function couponState(c: { redeemedAt: Date | string | null; expiresAt: Date | string }, now: Date): CouponState {
  if (c.redeemedAt) return 'REDEEMED';
  const exp = typeof c.expiresAt === 'string' ? Date.parse(c.expiresAt) : c.expiresAt.getTime();
  return now.getTime() >= exp ? 'EXPIRED' : 'ACTIVE';
}

/** 헷갈리는 글자(0·O, 1·I·L)를 뺀 코드 글자 */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** 화면에 보이는 6자리 코드 */
export function newCouponCode(rand: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)]).join('');
}

/** 가게 사용 확인 번호: 숫자 4자리 */
export const isShopPin = (v: unknown): v is string => typeof v === 'string' && /^\d{4}$/.test(v);
