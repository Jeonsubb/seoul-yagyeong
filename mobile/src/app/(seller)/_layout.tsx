// 셀러(OPERATOR)의 탭: 홈 / 자리 찾기 / 입지 점수 / 알림 / 내 정보.
// 알림 탭에는 안 읽은 알림 수가 배지로 붙는다.
import { useQuery } from '@tanstack/react-query';
import { RoleTabs } from '@/components';
import { notificationsQuery } from '@/features/manage/api';
import { useT } from '@/i18n';

export default function SellerTabs() {
  const t = useT();
  const unread = useQuery(notificationsQuery()).data?.unread ?? 0;
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('m.tab.home'), icon: 'home' },
        { name: 'slots', title: t('nav.slots'), icon: 'search' },
        { name: 'score', title: t('nav.score'), icon: 'chart' },
        {
          name: 'notifications',
          title: t('m.tab.alerts'),
          icon: 'bell',
          badge: unread,
          accessibilityLabel: unread > 0 ? t('m.tab.alertsUnread', { n: unread }) : undefined,
        },
        { name: 'me', title: t('m.tab.me'), icon: 'user' },
      ]}
    />
  );
}
