import { api, limitPublicRead, notFound, requestLocale } from '@/lib/api/http';
import { t } from '@/lib/i18n/translate';
import { couponView } from '@/lib/services/coupons';

/** GET /api/v1/coupons/{code}  쿠폰 한 장의 지금 상태(쓸 수 있음, 사용함, 기한이 지남) */
export const GET = api<{ code: string }>(async (req, { code }) => {
  await limitPublicRead();
  const coupon = await couponView(code);
  if (!coupon) throw notFound(t(requestLocale(req), 'coupon.error.notFound'));
  return coupon;
});
