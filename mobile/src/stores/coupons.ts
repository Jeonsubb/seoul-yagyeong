// 내 쿠폰: 로그인 없이 쓰도록 받은 쿠폰의 코드와 겉면에 적을 값만 기기에 둔다. 상태(사용함, 기한)는 서버에서 다시 받는다.
import { createDeviceStore } from './createStore';

export interface SavedCoupon {
  code: string;
  shopName: string;
  benefit: string;
  placeName: string;
  /** 쓸 수 있는 마지막 시각(ISO) */
  expiresAt: string;
  /** 이 기기에서 사용 확인을 마쳤는지 */
  redeemed?: boolean;
}

const MAX = 60;

export const couponsStore = createDeviceStore<SavedCoupon[]>('bamjari:coupons', [], (raw) =>
  Array.isArray(raw)
    ? raw
        .filter((x): x is SavedCoupon => !!x && typeof x === 'object' && typeof (x as SavedCoupon).code === 'string' && typeof (x as SavedCoupon).expiresAt === 'string')
        .map((x) => ({ code: x.code, shopName: String(x.shopName ?? ''), benefit: String(x.benefit ?? ''), placeName: String(x.placeName ?? ''), expiresAt: x.expiresAt, redeemed: x.redeemed === true }))
        .slice(0, MAX)
    : [],
);

/** 받은 쿠폰을 맨 앞에 둔다. 같은 코드가 있으면 바꾼다 */
export function saveCoupon(c: SavedCoupon) {
  couponsStore.update((cur) => [c, ...cur.filter((x) => x.code !== c.code)].slice(0, MAX));
}

export function markCouponRedeemed(code: string) {
  couponsStore.update((cur) => cur.map((x) => (x.code === code ? { ...x, redeemed: true } : x)));
}

export function useCoupons(): SavedCoupon[] {
  return couponsStore.useValue();
}
