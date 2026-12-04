import { api, limit, ok, readJson, requireManager, validate } from '@/lib/api/http';
import { createPlace } from '@/lib/services/places';
import { placeSchema } from '@/lib/validation';

/** POST /api/v1/manage/places  자리를 등록한다. 좌표로 가장 가까운 상권과 실시간 장소가 자동으로 연결된다. */
export const POST = api(async (req) => {
  const { user, kind, flags } = await requireManager(req);
  await limit('write', user.id);
  const place = await createPlace(user, kind, validate(placeSchema, await readJson(req)), flags);
  return ok({ id: place.id, trdarCd: place.trdarCd, hotspotCd: place.hotspotCd }, 201);
});
