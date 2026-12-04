import { api, limit, readJson, requireManager, validate } from '@/lib/api/http';
import { managePlace } from '@/lib/services/api-manage';
import { updatePlace } from '@/lib/services/places';
import { placeSchema } from '@/lib/validation';

/** GET /api/v1/manage/places/{id}  내 자리 상세: 등록 정보, 사진, 서류 상태, 슬롯 목록 */
export const GET = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  return managePlace(user, id, flags);
});

/** PUT /api/v1/manage/places/{id}  자리 정보를 고친다(등록할 때와 같은 항목을 모두 보낸다). */
export const PUT = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const place = await updatePlace(user, id, validate(placeSchema, await readJson(req)), flags);
  return { id: place.id, trdarCd: place.trdarCd, hotspotCd: place.hotspotCd };
});
