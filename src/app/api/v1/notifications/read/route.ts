import { api, requireUser } from '@/lib/api/http';
import { markAllNotificationsRead } from '@/lib/services/accounts';

/** POST /api/v1/notifications/read  알림을 모두 읽음으로 바꾼다. */
export const POST = api(async (req) => {
  const user = await requireUser(req);
  return { updated: await markAllNotificationsRead(user.id) };
});
