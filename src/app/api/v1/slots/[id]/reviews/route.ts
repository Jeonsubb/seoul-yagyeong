import { api, limit, ok, readJson, requireUser, validate } from '@/lib/api/http';
import { writeReview } from '@/lib/services/slots';
import { reviewSchema } from '@/lib/validation';

/** POST /api/v1/slots/{id}/reviews  셀러가 운영을 마친 자리(거점)에 리뷰를 남긴다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  await limit('write', user.id);
  await writeReview(user, id, 'OPERATOR_TO_PLACE', validate(reviewSchema, await readJson(req)));
  return ok({ slotId: id }, 201);
});
