import { api, limit, limitPublicRead, notFound, readJson, requestLocale, validate } from '@/lib/api/http';
import { t } from '@/lib/i18n/translate';
import { checkinInfo } from '@/lib/services/api-public';
import { recordCheckin } from '@/lib/services/outcomes';
import { checkinSchema } from '@/lib/validation';

/** GET /api/v1/checkins/{code}  방문 확인 대상과, 지금 받을 수 있는지. 여는 것만으로는 기록되지 않는다. */
export const GET = api<{ code: string }>(async (req, { code }) => {
  await limitPublicRead();
  const info = await checkinInfo(code);
  if (!info) throw notFound(t(requestLocale(req), 'checkin.error.notFound'));
  return info;
});

/** POST /api/v1/checkins/{code}  방문 확인을 남긴다. 같은 기기 값(token)으로 다시 보내면 already가 true다. */
export const POST = api<{ code: string }>(async (req, { code }) => {
  await limit('checkin', code);
  const { token, ...answers } = validate(checkinSchema, await readJson(req));
  return recordCheckin(code, token, answers, new Date(), requestLocale(req));
});
