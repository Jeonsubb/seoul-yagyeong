import { api, limit, ok, readJson, requireManager, validate } from '@/lib/api/http';
import { writeReview } from '@/lib/services/slots';
import { reviewSchema } from '@/lib/validation';

/** POST /api/v1/manage/slots/{id}/reviews  호스트가 운영을 마친 셀러에게 리뷰를 남긴다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user } = await requireManager(req);
  await limit('write', user.id);
  await writeReview(user, id, 'PLACE_TO_OPERATOR', validate(reviewSchema, await readJson(req)));
  return ok({ slotId: id }, 201);
});
