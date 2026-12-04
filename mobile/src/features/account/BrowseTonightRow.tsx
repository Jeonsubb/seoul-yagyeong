// "오늘 밤 둘러보기" 줄. 셀러·호스트·운영자가 시민에게 보이는 오늘 밤 화면(/tonight)을 탭 위에 띄워 본다.
import { useRouter } from 'expo-router';
import { RowLink } from '@/features/citizen/ui';
import { useT } from '@/i18n';

export function BrowseTonightRow() {
  const t = useT();
  const router = useRouter();
  return <RowLink icon="moon" title={t('m.me.tonight.title')} sub={t('m.me.tonight.sub')} onPress={() => router.push('/tonight')} />;
}
