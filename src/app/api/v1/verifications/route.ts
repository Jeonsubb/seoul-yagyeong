import { api, ok, requireUser } from '@/lib/api/http';
import { uploadVerification } from '@/lib/api/uploads';

/**
 * POST /api/v1/verifications  확인용 서류를 올린다(multipart: kind, file, note?, placeId?).
 * 기존 /api/verifications와 같은 처리다. 같은 대상·종류로 다시 올리면 그 건이 확인 대기로 돌아간다.
 */
export const POST = api(async (req) => {
  const user = await requireUser(req);
  const v = await uploadVerification(req, user);
  return ok({ id: v.id, kind: v.kind, status: v.status, placeId: v.placeId, note: v.note, isSample: v.isSample }, 201);
});
