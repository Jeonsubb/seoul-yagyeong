import { describe, expect, it } from 'vitest';
import { couponExpiry, couponState, isShopPin, newCouponCode } from '@/lib/domain/coupon';
import { couponIssueSchema, couponRedeemSchema, parseJson, shopSchema } from '@/lib/validation';

describe('골목 상점 쿠폰 규칙', () => {
  it('쿠폰은 발급한 밤의 다음 날 6시까지 쓸 수 있다', () => {
    // 12월 7일 22:00 KST → 12월 8일 06:00 KST(= 12월 7일 21:00 UTC)
    expect(couponExpiry(new Date('2026-12-07T13:00:00Z')).toISOString()).toBe('2026-12-07T21:00:00.000Z');
    // 자정을 넘긴 12월 8일 01:30 KST에 받아도 같은 밤이다
    expect(couponExpiry(new Date('2026-12-07T16:30:00Z')).toISOString()).toBe('2026-12-07T21:00:00.000Z');
  });
  it('상태: 사용함이 가장 먼저, 그다음 기한', () => {
    const exp = '2026-12-07T21:00:00.000Z';
    expect(couponState({ redeemedAt: null, expiresAt: exp }, new Date('2026-12-07T20:59:00Z'))).toBe('ACTIVE');
    expect(couponState({ redeemedAt: null, expiresAt: exp }, new Date('2026-12-07T21:00:00Z'))).toBe('EXPIRED');
    expect(couponState({ redeemedAt: '2026-12-07T14:00:00Z', expiresAt: exp }, new Date('2026-12-08T00:00:00Z'))).toBe('REDEEMED');
  });
  it('코드는 헷갈리는 글자를 뺀 6자리', () => {
    for (let i = 0; i < 50; i++) expect(newCouponCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(newCouponCode(() => 0)).toBe('AAAAAA');
  });
  it('가게 번호는 숫자 4자리', () => {
    expect(isShopPin('0420')).toBe(true);
    expect(isShopPin('420')).toBe(false);
    expect(isShopPin(4200)).toBe(false);
  });
});

describe('쿠폰·참여 상점 입력 검증', () => {
  it('쿠폰 받기와 사용 확인', () => {
    expect(parseJson(couponIssueSchema, { token: 'a'.repeat(20), shopId: 'shop1' }).ok).toBe(true);
    expect(parseJson(couponIssueSchema, { token: 'short', shopId: 'shop1' }).ok).toBe(false);
    expect(parseJson(couponRedeemSchema, { pin: '0000' }).ok).toBe(true);
    expect(parseJson(couponRedeemSchema, { pin: 0 }).ok).toBe(false);
  });
  it('참여 상점: 번호 4자리와 혜택이 있어야 한다', () => {
    const ok = parseJson(shopSchema, { name: '달빛 카페', category: 'CAFE', benefit: '음료 1,000원 할인', pin: '1234', active: false });
    expect(ok.ok && [ok.data.address, ok.data.active]).toEqual([null, false]);
    const noActive = parseJson(shopSchema, { name: '달빛 카페', category: 'CAFE', benefit: '음료 1,000원 할인', pin: '1234' });
    expect(noActive.ok && noActive.data.active).toBeUndefined();
    expect(parseJson(shopSchema, { name: '달빛 카페', category: 'CAFE', benefit: '음료 1,000원 할인', pin: '12' }).ok).toBe(false);
    expect(parseJson(shopSchema, { name: '달빛 카페', category: 'PUB', benefit: '음료 1,000원 할인', pin: '1234' }).ok).toBe(false);
  });
});
