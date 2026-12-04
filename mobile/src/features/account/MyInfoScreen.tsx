// 내 정보 탭(셀러와 호스트가 함께 쓴다): 계정과 로그아웃, 프로필·서류(셀러만), 오늘 밤 둘러보기, 맞춤 설정.
// 맞춤 설정을 고르는 곳이라 이 화면의 문구는 언어 설정을 따른다(일하는 화면의 본문은 한국어뿐이다).
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useAppRole } from '@/auth/roles';
import { Card, Divider, Screen } from '@/components';
import { RowLink, SectionTitle } from '@/features/citizen/ui';
import { SettingsCards } from '@/features/settings/SettingsCards';
import { useT } from '@/i18n';
import { AccountCard } from './AccountCard';
import { BrowseTonightRow } from './BrowseTonightRow';

export function MyInfoScreen() {
  const t = useT();
  const router = useRouter();
  const role = useAppRole();

  return (
    // 맞춤 설정이 이 화면에 있으므로 상단 바의 설정 버튼은 두지 않는다
    <Screen title={t('m.tab.me')} barRight={null}>
      <AccountCard />

      <Card flush style={styles.links}>
        {role === 'seller' ? (
          <>
            <RowLink icon="user" title={t('m.me.profile.title')} sub={t('m.me.profile.sub')} onPress={() => router.push('/operator/profile')} />
            <Divider inset={16} />
          </>
        ) : null}
        <BrowseTonightRow />
      </Card>

      <SectionTitle style={styles.section}>{t('prefs.title')}</SectionTitle>
      <SettingsCards />
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { marginTop: 12 },
  section: { marginTop: 32 },
});
