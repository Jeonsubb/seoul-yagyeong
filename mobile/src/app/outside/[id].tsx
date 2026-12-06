// 서울의 다른 밤 한 건(/outside/{id}): 서울시 공공데이터의 문화행사 또는 야경명소. 이 플랫폼의 일정이 아니다.
// 위쪽은 원문 사진(문화행사) 또는 그림, 그 아래 흰 시트에 출처 배지와 분류, 이름, 기간·시간·장소·요금·가는 길, 소개, 위치,
// 그리고 출처와 수집 시각을 적는다. 이름과 안내는 원문(한국어) 그대로다. 도장은 찍을 수 없다고 알린다.
// 아래에 길 찾기와 원문 보기를 붙인다.
import { formatKstDate, formatKstShort, fromKst } from '@shared/time';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isApiError } from '@/api/client';
import { useAppRole, useGoHome } from '@/auth/roles';
import { Button, Card, Chip, Icon, NightArt, SampleBadge, Screen, Text, YachiNote, type IconName, Day, NIGHT, useNightTheme } from '@/components';
import { useOutsideItem } from '@/features/citizen/api';
import { EndAlertButton } from '@/features/citizen/EndAlertButton';
import { MapBox } from '@/features/citizen/MapBox';
import { outsideArt } from '@/features/citizen/outside';
import { Collapsible, ErrorNote, Loading } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { openDirections } from '@/lib/maps';
import { colors, shadow, tint } from '@/theme';

const HERO_HEIGHT = 260;

function InfoRow({ icon, label, children }: { icon: IconName; label: string; children: string }) {
  return (
    <View style={styles.infoRow} accessible accessibilityLabel={`${label}, ${children}`}>
      <View style={styles.infoIcon}>
        <Icon name={icon} size={18} strokeWidth={2.1} color="night700" />
      </View>
      <View style={styles.infoText}>
        <Text variant="caption" weight="semibold" color="ink600">
          {label}
        </Text>
        <Text variant="body" weight="semibold">
          {children}
        </Text>
      </View>
    </View>
  );
}

export default function OutsideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const night = useNightTheme();
  const citizen = useAppRole() === 'citizen';
  const goHome = useGoHome();
  const backLabel = citizen ? t('nav.tonight') : t('m.common.back');
  const { data: o, error, isPending, refetch } = useOutsideItem(id);
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!o) return undefined;
      setStatusBarStyle(scrolledRef.current && !night ? 'dark' : 'light');
      return () => setStatusBarStyle(night ? 'light' : 'dark');
    }, [o, night]),
  );

  if (!o) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen backLabel={backLabel}>
        {isPending ? (
          <Loading />
        ) : notFound ? (
          <Card>
            <YachiNote expression="sleepy" title={t('m.outside.notFound')} body={t('notFound.body')} label={t('pamini.sleepy')} />
            <Button variant="secondary" title={citizen ? t('notFound.back') : t('m.common.home')} onPress={() => goHome()} />
          </Card>
        ) : (
          <Card>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )}
      </Screen>
    );
  }

  const dateOf = (d: string | null) => (d ? fromKst(d, '12:00') : null);
  const start = dateOf(o.startDate);
  const end = dateOf(o.endDate);
  const period = start && end ? (o.startDate === o.endDate ? formatKstDate(start, locale) : `${formatKstDate(start, locale)} – ${formatKstDate(end, locale)}`) : null;
  const where = [o.placeName, o.address, o.district && !(o.address ?? o.placeName).includes(o.district) ? o.district : null].filter(Boolean).join(' · ');

  const hero = (
    <View style={[styles.hero, { height: HERO_HEIGHT + insets.top }]}>
      {o.imageUrl ? (
        <Image source={{ uri: o.imageUrl }} accessibilityLabel={o.title} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <NightArt type={outsideArt(o)} style={StyleSheet.absoluteFill} />
      )}
      <View pointerEvents="none" style={[styles.scrim, { height: insets.top + 96 }]} />
    </View>
  );

  const overlay = (
    <>
      {scrolled ? <View pointerEvents="none" style={[styles.statusBand, night && styles.statusBandNight, { height: insets.top + 64 }]} /> : null}
      <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + 6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={() => (router.canGoBack() ? router.back() : goHome())} style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
          <Day>
            <Icon name="back" size={22} strokeWidth={2.4} color="ink900" />
          </Day>
        </Pressable>
      </View>
    </>
  );

  return (
    <Screen
      hero={hero}
      overlay={overlay}
      scrollProps={{
        scrollEventThrottle: 32,
        onScroll: (ev) => {
          const past = ev.nativeEvent.contentOffset.y > HERO_HEIGHT - 40;
          if (past !== scrolledRef.current) {
            scrolledRef.current = past;
            setScrolled(past);
            setStatusBarStyle(past && !night ? 'dark' : 'light');
          }
        },
      }}
      // 원문 링크가 있으면 원문 보기가 노란 버튼이고, 없으면 길 찾기가 그 자리를 차지한다
      footer={
        <View style={styles.footerRow}>
          <Button
            variant={o.url ? 'secondary' : 'primary'}
            title={t('m.event.directions')}
            onPress={() => void openDirections(o.lat, o.lng, o.placeName)}
            style={o.url ? [styles.dirButton, night ? styles.solidNight : styles.solid] : styles.flex}
          />
          {o.url ? <Button title={t('m.outside.original')} onPress={() => void Linking.openURL(o.url!).catch(() => undefined)} style={styles.flex} /> : null}
        </View>
      }
    >
      <View style={styles.chips}>
        <Chip tone="night" label={t(`m.outside.badge.${o.source}`)} />
        <Chip label={o.category} />
        {o.isFree != null ? <Chip tone={o.isFree ? 'success' : 'default'} label={o.isFree ? t('m.outside.free') : t('m.outside.paid')} /> : null}
        {o.sample ? <SampleBadge /> : null}
      </View>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {o.title}
      </Text>
      <View style={styles.info}>
        {period ? <InfoRow icon="clock" label={t('m.outside.period')}>{period}</InfoRow> : null}
        {o.timeText ? <InfoRow icon="moon" label={t('m.outside.time')}>{o.timeText}</InfoRow> : null}
        <InfoRow icon="pin" label={t('m.outside.place')}>{where}</InfoRow>
        {o.feeText ? <InfoRow icon="won" label={t('m.outside.fee')}>{o.feeText}</InfoRow> : null}
        {o.transit ? <InfoRow icon="map" label={t('m.outside.transit')}>{o.transit}</InfoRow> : null}
      </View>

      {/* 행사가 끝나는 시각에 근처 골목의 열린 자리를 알려 준다(오늘 열리는 문화행사에만 보인다) */}
      <EndAlertButton item={o} />

      <View style={styles.more}>
        <Collapsible title={t('m.event.more')}>
          {o.description ? (
            <Text variant="body" color="ink800">
              {o.description}
            </Text>
          ) : null}
          <MapBox ariaLabel={t('event.mapAria', { place: o.placeName })} pins={[{ id: o.id, lat: o.lat, lng: o.lng, title: o.placeName, description: o.address ?? undefined }]} height={180} singleDelta={0.012} />
          <Text variant="label" color="ink600">
            {t('m.outside.checkNote')}
          </Text>
        </Collapsible>
      </View>

      {/* 출처와 수집 시각: 공공누리 1유형(출처 표시)이라 빼지 않는다 */}
      <View style={styles.source}>
        <Text variant="caption" weight="semibold" color="ink600">
          {t('m.outside.source', { label: o.sourceInfo.label, origin: o.sourceInfo.origin })}
        </Text>
        <Text variant="caption" color="ink500">
          {o.sourceInfo.dataset} · {t('m.outside.fetched', { time: formatKstShort(new Date(o.fetchedAt), locale) })}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  hero: { width: '100%', overflow: 'hidden', backgroundColor: colors.night900 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: 'linear-gradient(to bottom, rgba(21, 23, 59, 0.5) 0%, rgba(21, 23, 59, 0) 100%)' },
  statusBandNight: { backgroundImage: `linear-gradient(to bottom, ${NIGHT.paper} 0%, ${NIGHT.paper} 55%, rgba(15, 17, 48, 0) 100%)` },
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: `linear-gradient(to bottom, ${colors.paper} 0%, ${colors.paper} 55%, rgba(255, 255, 255, 0) 100%)` },
  overlay: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center' },
  circle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255, 255, 255, 0.94)', boxShadow: shadow.float },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { marginBottom: 2 },
  gap6: { marginTop: 6 },
  gap12: { marginTop: 12 },
  info: { marginTop: 16, borderRadius: 20, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 4 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  infoIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: tint(0.1) },
  infoText: { flex: 1, gap: 1 },
  section: { marginTop: 26 },
  more: { marginTop: 18 },
  source: { gap: 2, marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.2), paddingTop: 12 },
  footerRow: { flexDirection: 'row', gap: 10 },
  dirButton: { width: 128 },
  solid: { backgroundColor: colors.night100 },
  solidNight: { backgroundColor: NIGHT.raised },
});
