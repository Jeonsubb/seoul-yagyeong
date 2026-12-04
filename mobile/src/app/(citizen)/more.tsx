// 시민의 탭: 더보기. 셀러·호스트로 시작하기(로그인·가입), 맞춤 설정(언어·연령대·큰 글씨), 도움말(앱 가이드, 처음 안내 다시 보기).
// 화면 끝에는 "서울시 공식 서비스가 아니며…" 고지가 붙는다(Screen의 기본 동작).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Screen, Text } from '@/components';
import { replayOnboarding } from '@/features/citizen/onboardingStore';
import { RowLink, SectionTitle } from '@/features/citizen/ui';
import { SettingsCards } from '@/features/settings/SettingsCards';
import { useLocale, useT } from '@/i18n';

export default function MoreTab() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();

  return (
    // 맞춤 설정이 이 화면에 있으므로 상단 바의 설정 버튼은 두지 않는다
    <Screen title={t('m.tab.more')} barRight={null}>
      <Card>
        <Text variant="lead" weight="bold" accessibilityRole="header">
          {t('m.more.join.title')}
        </Text>
        <Text variant="body" color="ink700" style={styles.joinBody}>
          {t('m.more.join.body')}
        </Text>
        {locale !== 'ko' ? (
          <Text variant="label" color="ink600" style={styles.joinNote}>
            {t('m.more.join.koreanOnly')}
          </Text>
        ) : null}
        <View style={styles.joinButtons}>
          <Button title={t('m.more.join.login')} onPress={() => router.push('/login')} />
          <Button variant="secondary" title={t('m.more.join.signup')} onPress={() => router.push('/signup')} />
        </View>
      </Card>

      <SectionTitle style={styles.section}>{t('prefs.title')}</SectionTitle>
      <SettingsCards />

      <SectionTitle style={styles.section}>{t('m.more.help')}</SectionTitle>
      <Card flush>
        <RowLink icon="flag" title={t('guide.title')} sub={t('guide.desc')} onPress={() => router.push('/guide')} />
        <Divider inset={16} />
        <RowLink
          icon="moon"
          title={t('prefs.replay')}
          onPress={() => {
            replayOnboarding();
            router.navigate('/(citizen)');
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  joinBody: { marginTop: 4 },
  joinNote: { marginTop: 8 },
  joinButtons: { gap: 8, marginTop: 16 },
  section: { marginTop: 32 },
});
