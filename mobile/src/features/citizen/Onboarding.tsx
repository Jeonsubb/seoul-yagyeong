// 첫 방문 안내(시민): 야치가 말풍선으로 사용법을 세 단계로 소개하고, 언어와 연령대를 먼저 고를 수 있게 한다.
// 건너뛸 수 있고, 한 번 닫으면 같은 기기에서는 다시 띄우지 않는다. 앱 가이드에서 다시 볼 수 있다.
import { AGE_BANDS } from '@shared/domain/fees';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Segment, Text } from '@/components';
import { LOCALES, LOCALE_NAME, useLocale, useT, type AppMessageKey } from '@/i18n';
import { setLanguage, usePrefs } from '@/stores';
import { colors, radius, shadow, tint } from '@/theme';
import { useOnboarding } from './onboardingStore';
import { MovingYachi } from './ui';

const STEPS: AppMessageKey[] = ['onboarding.citizen.step1', 'onboarding.citizen.step2', 'onboarding.citizen.step3'];
const LANGUAGE_OPTIONS = LOCALES.map((l) => ({ value: l, label: LOCALE_NAME[l] }));

export function Onboarding() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { prefs, setAge } = usePrefs();
  const { seen, markSeen } = useOnboarding();
  const [step, setStep] = useState(0);

  if (seen !== false) return null;
  const last = step === STEPS.length - 1;

  return (
    <View accessibilityLabel={t('onboarding.aria')} style={styles.card}>
      <View style={styles.talk}>
        <MovingYachi expression={last ? 'excited' : 'guide'} motion={last ? 'bounce' : 'none'} size={84} label={t('pamini.guiding')} />
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <Text variant="label" weight="bold">
            {t('onboarding.citizen.title')}
          </Text>
          <View style={styles.stepRow}>
            <View style={styles.stepNo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text variant="caption" weight="bold" tabular>
                {step + 1}
              </Text>
            </View>
            <Text variant="lead" style={styles.stepText} accessibilityLabel={`${t('onboarding.stepSr', { total: STEPS.length, n: step + 1 })}${t(STEPS[step])}`}>
              {t(STEPS[step])}
            </Text>
          </View>
        </View>
      </View>

      {/* 언어와 연령대를 먼저 고를 수 있다. 둘 다 건너뛰어도 된다 */}
      <View style={styles.pickers}>
        <Text variant="label" weight="semibold" color="ink700">
          {t('prefs.language')}
        </Text>
        <Segment value={locale} options={LANGUAGE_OPTIONS} onChange={setLanguage} accessibilityLabel={t('prefs.language')} />
        <Text variant="label" weight="semibold" color="ink700" style={styles.ageLabel}>
          {t('age.pickLabel')}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ageScroll} contentContainerStyle={styles.ageRow}>
          {AGE_BANDS.map((a) => (
            <Chip key={a.key} label={t(`age.${a.key}`)} selected={prefs.age === a.key} onPress={() => setAge(prefs.age === a.key ? null : a.key)} />
          ))}
        </ScrollView>
      </View>

      <View style={styles.actions}>
        <Button small block={false} variant="ghost" title={t('onboarding.skip')} onPress={markSeen} style={styles.skip} />
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {STEPS.map((k, i) => (
            <View key={k} style={[styles.dot, i === step && styles.dotOn]} />
          ))}
        </View>
        <View style={styles.spacer} />
        {step > 0 ? <Button small block={false} variant="secondary" title={t('onboarding.prev')} onPress={() => setStep(step - 1)} /> : null}
        <Button small block={false} title={last ? t('onboarding.start') : t('onboarding.next')} onPress={() => (last ? markSeen() : setStep(step + 1))} />
      </View>
      <Button
        small
        variant="ghost"
        title={t('onboarding.guide')}
        onPress={() => {
          markSeen();
          router.push('/guide');
        }}
        style={styles.guide}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.lamp500, backgroundColor: colors.surface, padding: 16, boxShadow: shadow.card },
  talk: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bubble: { flex: 1, marginBottom: 12, backgroundColor: colors.lamp200, borderRadius: radius.md, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 12 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 4 },
  stepNo: { width: 20, height: 20, marginTop: 3, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  stepText: { flex: 1 },
  pickers: { marginTop: 4, borderRadius: radius.md, backgroundColor: tint(0.05), padding: 12, gap: 8 },
  ageLabel: { marginTop: 4 },
  ageScroll: { marginHorizontal: -12 },
  ageRow: { gap: 8, paddingHorizontal: 12 },
  actions: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  skip: { paddingHorizontal: 6 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: tint(0.2) },
  dotOn: { width: 16, backgroundColor: colors.night900 },
  spacer: { flex: 1 },
  guide: { marginTop: 4 },
});
