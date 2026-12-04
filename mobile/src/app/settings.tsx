// 맞춤 설정(시트). 탭 화면의 상단 바에서 연다. 언어, 연령대, 큰 글씨를 고르고 모두 이 기기에만 저장한다.
// 같은 카드가 시민의 더보기 탭과 셀러·호스트의 내 정보 탭에도 들어 있다(features/settings/SettingsCards.tsx).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Screen, Text } from '@/components';
import { SettingsCards } from '@/features/settings/SettingsCards';
import { useT } from '@/i18n';

export default function SettingsScreen() {
  const t = useT();
  const router = useRouter();

  return (
    <Screen bar="none" sheet disclaimer={false}>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {t('prefs.title')}
        </Text>
        <Button small block={false} variant="secondary" title={t('m.common.done')} onPress={() => router.back()} style={styles.done} />
      </View>
      <SettingsCards />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20 },
  title: { flex: 1 },
  done: { alignSelf: 'center' },
});
