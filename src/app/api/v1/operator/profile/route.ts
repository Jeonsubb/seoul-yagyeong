import { api, limit, readJson, requireUser, validate } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { saveOperatorProfile } from '@/lib/services/accounts';
import { profileSchema } from '@/lib/validation';

/** PUT /api/v1/operator/profile  셀러 프로필을 만들거나 고친다. */
export const PUT = api(async (req) => {
  const user = await requireUser(req);
  await limit('write', user.id);
  const p = await saveOperatorProfile(user, validate(profileSchema, await readJson(req)), getFlags());
  return { displayName: p.displayName, bio: p.bio, contentTypes: p.contentTypes, region: p.region, portfolioUrl: p.portfolioUrl, isSample: p.isSample };
});
