import { api, limit, ok, readJson, requireManager, validate } from '@/lib/api/http';
import { createShop, shopShape } from '@/lib/services/coupons';
import { shopSchema } from '@/lib/validation';

/** POST /api/v1/manage/places/{id}/shops  거점의 참여 상점(쿠폰을 주는 골목 가게)을 등록한다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const shop = await createShop(user, id, validate(shopSchema, await readJson(req)), flags);
  return ok({ ...shopShape(shop), pin: shop.pin, active: shop.active, issued: 0, redeemed: 0 }, 201);
});
