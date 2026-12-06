import { api, limit, readJson, requireManager, validate } from '@/lib/api/http';
import { shopShape, updateShop } from '@/lib/services/coupons';
import { shopSchema } from '@/lib/validation';

/** PUT /api/v1/manage/shops/{id}  참여 상점을 고친다. active를 false로 보내면 쿠폰을 더 받지 않는다(이미 받은 쿠폰은 쓸 수 있다). */
export const PUT = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const shop = await updateShop(user, id, validate(shopSchema, await readJson(req)), flags);
  return { ...shopShape(shop), pin: shop.pin, active: shop.active };
});
