// 근처 가게: 거점의 참여 상점(상인회가 등록한 기존 골목 가게)과 쿠폰 혜택.
// 현장 QR로 도장을 찍으면 이 가운데 한 곳의 쿠폰으로 바꿔 쓸 수 있다. 가게 이름은 등록된 그대로 적는다.
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, NIGHT, SampleBadge, Text, useNight } from '@/components';
import { useT } from '@/i18n';
import { radius, tint } from '@/theme';
import type { Shop } from './api';

/** 가게 한 줄: 이름, 종류와 위치, 쿠폰 혜택. onPress를 주면 고를 수 있는 줄이 된다 */
export function ShopRow({ shop, onPress, busy }: { shop: Shop; onPress?: () => void; busy?: boolean }) {
  const t = useT();
  const night = useNight();
  const sub = [t(`shop.cat.${shop.category}`), shop.address].filter(Boolean).join(' · ');
  const body = (
    <>
      <View style={styles.text}>
        <View style={styles.title}>
          <Text variant="body" weight="bold" numberOfLines={1} style={styles.shrink}>
            {shop.name}
          </Text>
          {shop.isSample ? <SampleBadge label={t('sample.short')} /> : null}
        </View>
        <Text variant="label" color="ink600" numberOfLines={1}>
          {sub}
        </Text>
        <Text variant="label" weight="bold" color="night700" numberOfLines={2} style={styles.benefit}>
          {shop.benefit}
        </Text>
      </View>
      {onPress ? <Icon name="chevron" size={16} color="ink500" /> : null}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${shop.name}, ${sub}, ${shop.benefit}`}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.row, night && styles.rowNight, (pressed || busy) && styles.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={`${shop.name}, ${sub}, ${shop.benefit}`} style={[styles.row, night && styles.rowNight]}>
      {body}
    </View>
  );
}

/** 콘텐츠 상세의 "근처 가게": 참여 상점을 세 곳까지 보여 준다 */
export function ShopList({ shops, max = 3 }: { shops: Shop[]; max?: number }) {
  const t = useT();
  if (shops.length === 0) return null;
  return (
    <View style={styles.list}>
      <Text variant="section" weight="heavy" accessibilityRole="header">
        {t('shop.title')}
        <Text variant="lead" weight="bold" color="ink500" tabular>
          {' '}
          {shops.length}
        </Text>
      </Text>
      <View style={styles.rows}>
        {shops.slice(0, max).map((s) => (
          <ShopRow key={s.id} shop={s} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  list: { marginTop: 22 },
  rows: { gap: 8, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, backgroundColor: tint(0.05), paddingHorizontal: 14, paddingVertical: 11 },
  rowNight: { backgroundColor: NIGHT.fill },
  text: { flex: 1, minWidth: 0 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  benefit: { marginTop: 3 },
});
