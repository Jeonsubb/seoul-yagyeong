// 서울의 다른 밤(서울시 공공데이터의 문화행사·야경명소) 카드와 줄.
// 플랫폼 일정과 헷갈리지 않게: 그림 위에 출처 배지("서울시 문화행사"·"서울시 야경명소")를 붙이고,
// 카드는 그림자 없이 테두리만 둔다. 이름과 시간은 원문 그대로 적는다(해석하지 않는다).
import { outsideTypeOf } from '@shared/domain/outside';
import type { Locale } from '@shared/i18n/config';
import { formatKstDate, fromKst } from '@shared/time';
import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Day, NIGHT, NightArt, SampleBadge, Text, useNight, type NightArtKind } from '@/components';
import { useLocale, useT, type AppTranslate } from '@/i18n';
import { colors, radius, tint } from '@/theme';
import type { OutsideItem } from './api';

/** 사진이 없을 때 깔 그림: 야경명소는 강과 다리, 문화행사는 분류에 맞는 유형 그림 */
export function outsideArt(item: Pick<OutsideItem, 'source' | 'category'>): NightArtKind {
  return item.source === 'NIGHT_VIEW' ? 'VIEW' : (outsideTypeOf(item.category) ?? 'EXPERIENCE');
}

/** "오늘까지" / "12.28(월)까지". 야경명소처럼 기간이 없으면 빈 글자 */
export function periodText(item: Pick<OutsideItem, 'endDate'>, day: string, locale: Locale, t: AppTranslate): string {
  if (!item.endDate) return '';
  if (item.endDate === day) return t('m.outside.today');
  const d = fromKst(item.endDate, '12:00');
  return d ? t('m.outside.until', { date: formatKstDate(d, locale) }) : '';
}

/** 큰 카드(가로로 넘겨 본다) */
export function OutsideCard({ item, day, width = 200 }: { item: OutsideItem; day: string; width?: number }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const period = periodText(item, day, locale, t);
  const night = useNight();
  // 야경명소는 이름이 곧 장소라 자치구만, 문화행사는 장소와 자치구
  const where = item.source === 'NIGHT_VIEW' ? (item.district ?? '') : item.district && !item.placeName.includes(item.district) ? `${item.placeName} · ${item.district}` : item.placeName;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[t(`m.outside.badge.${item.source}`), item.title, where, period, item.timeText, item.sample ? t('sample.badge') : null].filter(Boolean).join(', ')}
      onPress={() => router.push(`/outside/${item.id}`)}
      style={({ pressed }) => [styles.card, night && styles.cardNight, { width }, pressed && styles.pressed]}
    >
      <View style={styles.art}>
        {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <NightArt type={outsideArt(item)} style={StyleSheet.absoluteFill} />}
        <View style={styles.badge}>
          <Day>
            <Text variant="caption" weight="bold" numberOfLines={1} style={styles.badgeText}>
              {t(`m.outside.badge.${item.source}`)}
            </Text>
          </Day>
        </View>
      </View>
      <View style={styles.body}>
        <Text variant="body" weight="bold" numberOfLines={2}>
          {item.title}
        </Text>
        <Text variant="label" color="ink600" numberOfLines={1}>
          {where}
        </Text>
        {item.timeText ? (
          <Text variant="caption" color="ink600" numberOfLines={1}>
            {item.timeText}
          </Text>
        ) : null}
        <View style={styles.tags}>
          {period ? (
            <Text variant="caption" weight="bold" color="night700">
              {period}
            </Text>
          ) : null}
          {item.isFree === true ? (
            <View style={styles.free}>
              <Text variant="caption" weight="bold" color="mint600" style={styles.freeText}>
                {t('m.outside.free')}
              </Text>
            </View>
          ) : null}
          {item.sample ? <SampleBadge label={t('sample.short')} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/** 줄(도장판의 "근처의 다른 밤"): 작은 그림, 출처, 이름, 걷는 시간 */
export function OutsideRow({ item, sub }: { item: OutsideItem; sub: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[t(`m.outside.badge.${item.source}`), item.title, sub].join(', ')}
      onPress={() => router.push(`/outside/${item.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.thumb} resizeMode="cover" /> : <NightArt type={outsideArt(item)} style={styles.thumb} />}
      <View style={styles.rowText}>
        <Text variant="caption" weight="bold" color="night700" numberOfLines={1}>
          {t(`m.outside.badge.${item.source}`)}
        </Text>
        <Text variant="body" weight="bold" numberOfLines={1}>
          {item.title}
        </Text>
        <Text variant="label" color="ink600" numberOfLines={1}>
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  card: { overflow: 'hidden', borderRadius: radius.xl, borderWidth: 1, borderColor: tint(0.14), backgroundColor: colors.surface },
  cardNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  art: { height: 116 },
  // 출처 배지: 흰 알약. 그림·사진 어느 위에서도 읽힌다
  badge: { position: 'absolute', left: 8, top: 8, maxWidth: '90%', borderRadius: radius.pill, backgroundColor: 'rgba(255, 255, 255, 0.94)', paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, lineHeight: 14 },
  body: { gap: 2, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  free: { borderRadius: radius.pill, backgroundColor: 'rgba(143, 220, 184, 0.32)', paddingHorizontal: 7, paddingVertical: 1 },
  freeText: { fontSize: 11, lineHeight: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  thumb: { width: 56, height: 56, borderRadius: 14, overflow: 'hidden' },
  rowText: { flex: 1, minWidth: 0 },
});
