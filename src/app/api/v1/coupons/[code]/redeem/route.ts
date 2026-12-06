import { api, limit, readJson, requestLocale, validate } from '@/lib/api/http';
import { redeemCoupon } from '@/lib/services/coupons';
import { couponRedeemSchema } from '@/lib/validation';

/** POST /api/v1/coupons/{code}/redeem  사용 확인. 가게 직원이 손님 화면에 가게 번호 4자리(pin)를 입력한다. 한 번만 쓸 수 있다. */
export const POST = api<{ code: string }>(async (req, { code }) => {
  await limit('checkin', `coupon:${code}`);
  const { pin } = validate(couponRedeemSchema, await readJson(req));
  return redeemCoupon(code, pin, new Date(), requestLocale(req));
});
