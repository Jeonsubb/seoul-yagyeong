// 앱 가이드(/guide). 시민의 사용법 다섯 단계(문구는 웹과 같은 사전의 guide.citizen.*)와 맞춤 설정으로 가는 줄.
// 시민의 오늘 밤 탭과 더보기 탭에서 연다.
// 화면 끝에 "서울시 공식 서비스가 아니며…" 고지를 붙인다.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Screen, Text, Day } from '@/components';
import { replayOnboarding } from '@/features/citizen/onboardingStore';
import { RowLink, YachiTalk } from '@/features/citizen/ui';
import { useT } from '@/i18n';
import { colors } from '@/theme';

const STEPS = [1, 2, 3, 4, 5] as const;

export default function GuideScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen title={t('guide.title')} backLabel={t('nav.tonight')} disclaimer>
      <YachiTalk expression="guide" size={76} label={t('pamini.guiding')}>
        {t('guide.citizen.say')}
      </YachiTalk>

      <Card flush style={styles.steps}>
        {STEPS.map((n, i) => (
          <View key={n}>
            {i > 0 ? <Divider inset={16} /> : null}
            <View style={styles.step} accessible accessibilityLabel={`${n}. ${t(`guide.citizen.s${n}.title`)}. ${t(`guide.citizen.s${n}.body`)}`}>
              <View style={styles.no}>
                <Day>
                  <Text variant="label" weight="bold" tabular>
                    {n}
                  </Text>
                </Day>
              </View>
              <View style={styles.stepText}>
                <Text variant="lead" weight="bold">
                  {t(`guide.citizen.s${n}.title`)}
                </Text>
                <Text variant="body" color="ink700">
                  {t(`guide.citizen.s${n}.body`)}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </Card>

      <Button title={t('guide.citizen.cta')} onPress={() => router.dismissTo('/(citizen)')} style={styles.cta} />

      <Card flush style={styles.section}>
        <RowLink icon="settings" title={t('prefs.title')} sub={t('m.guide.settings.sub')} onPress={() => router.push('/settings')} />
        <Divider inset={16} />
        <RowLink
          icon="flag"
          title={t('prefs.replay')}
          onPress={() => {
            replayOnboarding();
            router.dismissTo('/(citizen)');
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { marginTop: 12 },
  step: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  no: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  stepText: { flex: 1, gap: 2 },
  cta: { marginTop: 16 },
  section: { marginTop: 28 },
});
