import { api, requireUser } from '@/lib/api/http';
import { notificationInbox } from '@/lib/services/accounts';

/** GET /api/v1/notifications  알림함(최근 50건)과 안 읽은 알림의 전체 수 */
export const GET = api(async (req) => {
  const user = await requireUser(req);
  const { unread, items } = await notificationInbox(user.id);
  return {
    unread,
    // title·body는 한국어 문장, href는 웹 화면의 경로다(앱은 type과 href로 이동할 화면을 고른다).
    items: items.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, href: n.href, readAt: n.readAt, createdAt: n.createdAt })),
  };
});
