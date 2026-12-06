import { api, limit, readJson, requestLocale, validate } from '@/lib/api/http';
import { issueCoupon } from '@/lib/services/coupons';
import { couponIssueSchema } from '@/lib/validation';

/**
 * POST /api/v1/checkins/{code}/coupon  방문 확인을 남긴 기기에 근처 참여 상점의 쿠폰을 발급한다.
 * token은 방문 확인 때 보낸 기기 값이다. 방문 확인 한 번에 한 장이고, 다시 요청하면 처음 받은 쿠폰이 온다(already).
 */
export const POST = api<{ code: string }>(async (req, { code }) => {
  await limit('checkin', code);
  const { token, shopId } = validate(couponIssueSchema, await readJson(req));
  return issueCoupon(code, token, shopId, new Date(), requestLocale(req));
});
