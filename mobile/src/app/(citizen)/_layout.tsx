// 시민(로그인하지 않음)의 탭: 오늘 밤 / 도장판 / 찜 / 더보기.
// 자리 찾기와 입지 점수는 셀러·호스트의 탭에 있다. 시민은 더보기의 "셀러·호스트로 시작하기"에서 로그인한다.
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { RoleTabs } from '@/components';
import { onEndAlertTap } from '@/features/citizen/endAlert';
import { useT } from '@/i18n';

export default function CitizenTabs() {
  const router = useRouter();
  // 행사 종료 알림을 누르면 오늘 밤 화면을 연다(지금의 코스와 열린 자리가 보인다)
  useEffect(() => onEndAlertTap(() => router.navigate('/(citizen)')), [router]);
  const t = useT();
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('nav.tonight'), icon: 'moon' },
        { name: 'stamps', title: t('m.tab.stamps'), icon: 'stamp' },
        { name: 'favorites', title: t('nav.favorites'), icon: 'heart' },
        { name: 'more', title: t('m.tab.more'), icon: 'more' },
      ]}
    />
  );
}
