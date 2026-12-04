import { api, ok, requireManager } from '@/lib/api/http';
import { uploadPlacePhoto } from '@/lib/api/uploads';
import { photoShape } from '@/lib/services/api-shapes';

/** POST /api/v1/manage/places/{id}/photos  거점 사진을 올린다(multipart: file, alt). 기존 /api/places/{id}/photos와 같은 처리다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user } = await requireManager(req);
  return ok(photoShape(await uploadPlacePhoto(req, user, id)), 201);
});
