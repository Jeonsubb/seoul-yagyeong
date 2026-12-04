// 호스트(VENUE_MANAGER)의 탭: 홈(지금 할 일) / 내 거점 / 입지 점수 / 알림 / 내 정보.
// 알림 탭에는 안 읽은 알림 수가 배지로 붙는다. 승인 전의 호스트도 같은 탭을 보고, 홈과 내 거점에 승인 대기 안내가 나온다.
import { useQuery } from '@tanstack/react-query';
import { RoleTabs } from '@/components';
import { notificationsQuery } from '@/features/manage/api';
import { useT } from '@/i18n';

export default function HostTabs() {
  const t = useT();
  const unread = useQuery(notificationsQuery()).data?.unread ?? 0;
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('m.tab.home'), icon: 'home' },
        { name: 'places', title: t('m.tab.places'), icon: 'pin' },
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
