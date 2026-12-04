// 맞춤 설정의 카드 셋: 언어, 연령대, 큰 글씨. 모두 이 기기에만 저장한다.
// 설정 시트(/settings), 시민의 더보기 탭, 셀러·호스트의 내 정보 탭이 함께 쓴다.
import { AGE_BANDS } from '@shared/domain/fees';
import { StyleSheet, Switch, View } from 'react-native';
import { Card, Chip, Segment, Text } from '@/components';
import { LOCALES, LOCALE_NAME, useLocale, useT } from '@/i18n';
import { setLanguage, usePrefs } from '@/stores';
import { colors, tint } from '@/theme';

const LANGUAGE_OPTIONS = LOCALES.map((l) => ({ value: l, label: LOCALE_NAME[l] }));

export function SettingsCards() {
  const t = useT();
  const locale = useLocale();
  const { prefs, setAge, setBigText } = usePrefs();

  return (
    <View style={styles.cards}>
      <Card>
        <Text variant="body" weight="semibold" color="ink800" style={styles.label}>
          {t('prefs.language')}
        </Text>
        <Segment value={locale} options={LANGUAGE_OPTIONS} onChange={setLanguage} accessibilityLabel={t('prefs.language')} />
      </Card>

      <Card>
        <Text variant="body" weight="semibold" color="ink800" style={styles.label}>
          {t('age.pickLabel')}
        </Text>
        <View style={styles.chips}>
          <Chip label={t('m.settings.ageNone')} selected={prefs.age === null} onPress={() => setAge(null)} />
          {AGE_BANDS.map((a) => (
            <Chip key={a.key} label={t(`age.${a.key}`)} selected={prefs.age === a.key} onPress={() => setAge(a.key)} />
          ))}
        </View>
        <Text variant="label" color="ink600" style={styles.hint}>
          {t('age.pickHint')}
        </Text>
      </Card>

      <Card>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text variant="lead" weight="semibold">
              {t('prefs.bigText')}
            </Text>
            <Text variant="label" color="ink600">
              {t('prefs.bigTextHint')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('prefs.bigText')}
            value={prefs.bigText}
            onValueChange={setBigText}
            trackColor={{ false: tint(0.2), true: colors.night700 }}
            thumbColor={colors.surface}
            ios_backgroundColor={tint(0.2)}
          />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 12 },
  label: { marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { marginTop: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1, gap: 2 },
});
