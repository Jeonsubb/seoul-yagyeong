import { api, limit, requireManager } from '@/lib/api/http';
import { removePlacePhoto } from '@/lib/services/places';

/** DELETE /api/v1/manage/photos/{photoId}  거점 사진을 지운다. */
export const DELETE = api<{ photoId: string }>(async (req, { photoId }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  return { placeId: await removePlacePhoto(user, photoId, flags) };
});
