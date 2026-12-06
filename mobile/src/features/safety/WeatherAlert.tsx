// 운영 시간의 날씨 경고(비·눈·한파 예보)와 우천 계획 한 줄.
// 서울시 실시간 도시데이터의 24시간 예보에서 온 값이고, 실제 수집 예보가 있을 때만 서버가 내려 준다.
import type { RainPlanKey, WeatherAlert } from '@shared/domain/run-safety';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Day, Icon, Text } from '@/components';
import { useT, type AppTranslate } from '@/i18n';
import { colors } from '@/theme';

/** "강수확률 70% · 비·눈이 오면 다른 날로 미뤄요" 또는 "최저 -6℃" */
export function weatherAlertDetail(alert: WeatherAlert, rainPlan: RainPlanKey | null, t: AppTranslate): string {
  if (alert.kind === 'COLD') return alert.temp != null ? t('weather.alert.temp', { n: alert.temp }) : '';
  return [alert.rainChance != null ? t('weather.alert.chance', { n: alert.rainChance }) : null, rainPlan ? t(`rain.${rainPlan}`) : null].filter(Boolean).join(' · ');
}

/** 노란 면의 경고 한 칸. 밝은 화면과 밤 화면, 남색 카드 위 어디에서나 같은 모습이다 */
export function WeatherAlertBanner({ alert, rainPlan = null, style }: { alert: WeatherAlert; rainPlan?: RainPlanKey | null; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const title = t(`weather.alert.${alert.kind}`);
  const detail = weatherAlertDetail(alert, rainPlan, t);
  return (
    <View accessible accessibilityRole="alert" accessibilityLabel={detail ? `${title}, ${detail}` : title} style={[styles.box, style]}>
      <Day>
        <Icon name="rain" size={22} strokeWidth={2} color="ink900" />
        <View style={styles.text}>
          <Text variant="body" weight="bold">
            {title}
          </Text>
          {detail ? (
            <Text variant="label" color="ink700">
              {detail}
            </Text>
          ) : null}
        </View>
      </Day>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, backgroundColor: colors.lamp200, paddingHorizontal: 14, paddingVertical: 11 },
  text: { flex: 1, gap: 1 },
});
