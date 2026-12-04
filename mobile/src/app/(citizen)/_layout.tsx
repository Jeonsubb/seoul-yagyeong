// 시민(로그인하지 않음)의 탭: 오늘 밤 / 도장판 / 찜 / 더보기.
// 자리 찾기와 입지 점수는 셀러·호스트의 탭에 있다. 시민은 더보기의 "셀러·호스트로 시작하기"에서 로그인한다.
import { RoleTabs } from '@/components';
import { useT } from '@/i18n';

export default function CitizenTabs() {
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
