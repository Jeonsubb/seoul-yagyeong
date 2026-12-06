// 콘텐츠 상세(/events/{슬롯 id}). 위쪽을 큰 그림(거점 사진이 있으면 사진, 없으면 유형별 밤 풍경 그림)으로 채우고,
// 그 아래 흰 시트에 유형·예시 표시, 제목, 셀러와 별점, 언제·어디·지금 이 근처(혼잡도·날씨, 기준 시각과 출처)를 한 묶음으로,
// 소개, 추천 연령대, 위치, 이용 안내, 신고를 둔다. 뒤로·공유·찜은 그림 위의 동그란 버튼이고, 아래에 길 찾기와 QR 방문 확인을 붙인다.
import { formatKstRange } from '@shared/time';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { Image, Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL, isApiError } from '@/api/client';
import { useAppRole, useGoHome } from '@/auth/roles';
import { Button, Card, Chip, Icon, NightArt, Notice, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { useEvent, useMeta, usePlace } from '@/features/citizen/api';
import { FavoriteButton } from '@/features/citizen/EventCard';
import { MapBox } from '@/features/citizen/MapBox';
import { ReportSheet } from '@/features/citizen/ReportSheet';
import { DataStampLine, ErrorNote, LiveLine, Loading, SectionTitle, Stars, useNow } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { durationText } from '@/lib/dates';
import { openDirections } from '@/lib/maps';
import { colors, radius, shadow, tint } from '@/theme';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const now = useNow();
  // 시민은 오늘 밤 탭에서, 셀러·호스트는 홈의 일정이나 오늘 밤 둘러보기에서 연다
  const citizen = useAppRole() === 'citizen';
  const goHome = useGoHome();
  const backLabel = citizen ? t('nav.tonight') : t('m.common.back');
  const { data: e, error, isPending, refetch } = useEvent(id);
  const meta = useMeta();
  const [reporting, setReporting] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const insets = useSafeAreaInsets();
  // 거점의 첫 사진(있으면 큰 그림 대신 쓴다)
  const photo = usePlace(e?.place.id ?? '').data?.photos[0];
  // 큰 그림 위에서는 상태 표시줄 글자를 흰색으로, 본문이 위로 올라오면 다시 남색으로 둔다. 화면을 떠나면 되돌린다
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!e) return undefined;
      setStatusBarStyle(scrolledRef.current ? 'dark' : 'light');
      return () => setStatusBarStyle('dark');
    }, [e]),
  );

  if (!e) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen backLabel={backLabel}>
        {isPending ? (
          <Loading />
        ) : notFound ? (
          <Card>
            <YachiNote expression="sleepy" title={t('event.notFoundTitle')} body={t('notFound.body')} label={t('pamini.sleepy')} />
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

  const start = new Date(e.startAt);
  const end = new Date(e.endAt);
  const when = formatKstRange(start, end, locale);
  const tonight = e.bucket === 'NOW' || e.bucket === 'SOON';
  const whenSub = e.bucket === 'NOW' ? t('m.event.endsIn', { time: durationText(end.getTime() - now.getTime(), t) }) : e.bucket === 'SOON' ? t('m.event.startsIn', { time: durationText(start.getTime() - now.getTime(), t) }) : null;

  const share = async () => {
    setShareFailed(false);
    try {
      // 웹의 같은 화면 주소를 함께 보낸다(앱이 없는 사람도 열 수 있게)
      await Share.share({ title: `${e.title} · ${t('brand')}`, message: `${e.title} · ${t('brand')}\n${t('event.shareText', { place: e.place.name, when })}\n${API_URL}/events/${e.id}` });
    } catch {
      setShareFailed(true);
    }
  };
  const directions = () => void openDirections(e.place.lat, e.place.lng, e.place.name);

  // 화면 위의 큰 그림: 거점 사진이 있으면 첫 사진, 없으면 유형별 밤 풍경 그림. 위쪽은 상태 표시줄 글자가 읽히게 어둡게 깐다
  const hero = (
    <View style={[styles.hero, { height: HERO_HEIGHT + insets.top }]}>
      {photo ? (
        <Image source={{ uri: `${API_URL}${photo.url}` }} accessibilityLabel={photo.alt ?? t('m.event.photoAlt', { place: e.place.name })} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <NightArt type={e.typeKey} style={StyleSheet.absoluteFill} />
      )}
      <View pointerEvents="none" style={[styles.scrim, { height: insets.top + 96 }]} />
    </View>
  );

  // 그림 위에 떠 있는 동그란 버튼: 뒤로, 공유, 찜. 본문이 위로 올라오면 상태 표시줄 뒤에 흰 띠를 깐다
  const overlay = (
    <>
      {scrolled ? <View pointerEvents="none" style={[styles.statusBand, { height: insets.top + 64 }]} /> : null}
      <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + 6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={() => (router.canGoBack() ? router.back() : goHome())} style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
          <Icon name="back" size={22} strokeWidth={2.4} color="ink900" />
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('share.button')} onPress={() => void share()} style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
            <Icon name="share" size={20} strokeWidth={2.1} color="ink900" />
          </Pressable>
          <View style={styles.circle}>
            <FavoriteButton id={e.id} title={e.title} compact />
          </View>
        </View>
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
            setStatusBarStyle(past ? 'dark' : 'light');
          }
        },
      }}
      // 아래에 붙는 버튼: 길 찾기와, 오늘 밤 열리는 콘텐츠면 현장 QR로 방문 확인. 노란 버튼은 하나만 둔다
      footer={
        <View style={styles.footerRow}>
          <Button variant={tonight ? 'secondary' : 'primary'} title={t('m.event.directions')} onPress={directions} style={tonight ? [styles.dirButton, styles.solid] : styles.flex} />
          {tonight ? <Button title={t('m.event.checkin')} icon={<Icon name="qr" size={20} />} onPress={() => router.push('/scan')} style={styles.flex} /> : null}
        </View>
      }
    >
      <View style={styles.chips}>
        <Chip label={t(`contentType.${e.typeKey}`)} />
        {e.bucket === 'NOW' ? <Chip tone="night" label={t('bucket.NOW')} /> : null}
        {e.ended ? <Chip label={t('event.ended')} /> : null}
        {e.sample ? <SampleBadge /> : null}
      </View>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {e.title}
      </Text>
      <View style={styles.operator}>
        <Text variant="label" color="ink600">
          {e.operatorName || t('event.operatorFallback')}
        </Text>
        {e.operatorRating.avg != null ? (
          <>
            <Stars value={e.operatorRating.avg} />
            <Text variant="label" color="ink600" tabular>
              {e.operatorRating.avg} ({e.operatorRating.count})
            </Text>
          </>
        ) : null}
      </View>
      {shareFailed ? (
        <Text variant="caption" color="danger" style={styles.shareNote} accessibilityLiveRegion="polite">
          {t('m.share.failed')}
        </Text>
      ) : null}

      {e.sample ? (
        <Notice tone="sample" style={styles.gap12}>
          {t('event.sampleNotice')}
        </Notice>
      ) : null}

      {/* 언제·어디·지금 이 근처를 한 묶음으로 */}
      <View style={styles.info}>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Icon name="clock" size={18} strokeWidth={2.1} color="night700" />
          </View>
          <View style={styles.infoText}>
            <Text variant="body" weight="bold" tabular>
              {when}
            </Text>
            {whenSub ? (
              <Text variant="label" color="ink600" tabular>
                {whenSub}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.infoLine} />
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${e.place.name}, ${e.place.address}`}
          onPress={() => router.push(`/places/${e.place.id}`)}
          style={({ pressed }) => [styles.infoRow, pressed && styles.pressed]}
        >
          <View style={styles.infoIcon}>
            <Icon name="pin" size={18} strokeWidth={2.1} color="night700" />
          </View>
          <View style={styles.infoText}>
            <Text variant="body" weight="bold">
              {e.place.name}
            </Text>
            <Text variant="label" color="ink600">
              {e.place.address}
            </Text>
          </View>
          <Icon name="chevron" size={16} color="ink300" />
        </Pressable>
        <View style={styles.infoLine} />
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Icon name="bolt" size={18} strokeWidth={2.1} color="night700" />
          </View>
          <View style={styles.infoText}>
            <Text variant="caption" weight="semibold" color="ink600" style={styles.nearby}>
              {t('event.nearbyNow')}
            </Text>
            <LiveLine live={e.live} />
          </View>
        </View>
      </View>

      <Text variant="lead" color="ink800" style={styles.intro}>
        {e.intro}
      </Text>
      <View style={styles.tags}>
        <Chip label={`${t('age.target')}: ${e.ages.length ? e.ages.map((a) => t(`age.${a}`)).join(' · ') : t('age.all')}`} />
      </View>
      {e.portfolioUrl ? (
        <Button small block={false} variant="secondary" title={t('event.portfolio')} onPress={() => void Linking.openURL(e.portfolioUrl!).catch(() => undefined)} style={styles.gap12} />
      ) : null}

      <SectionTitle style={styles.section}>{t('event.location')}</SectionTitle>
      <MapBox ariaLabel={t('event.mapAria', { place: e.place.name })} pins={[{ id: e.place.id, lat: e.place.lat, lng: e.place.lng, title: e.place.name, description: e.place.address }]} height={200} singleDelta={0.012} showLocate />
      {e.place.isSample ? (
        <Text variant="caption" color="ink500" style={styles.mapNote}>
          {t('event.sampleLocation')}
        </Text>
      ) : null}

      <SectionTitle style={styles.section}>{t('event.rules')}</SectionTitle>
      <View style={styles.rules}>
        {[t('event.rule.closing', { text: e.place.rules.closing }), t('event.rule.noise', { text: e.place.rules.noise })].map((line) => (
          <View key={line} style={styles.rule}>
            <View style={styles.bullet} />
            <Text variant="body" color="ink800" style={styles.ruleText}>
              {line}
            </Text>
          </View>
        ))}
      </View>

      <DataStampLine stamp={meta.data?.dataStamp} show={['realtime']} style={styles.section} />

      <Pressable accessibilityRole="button" accessibilityLabel={t('report.summary')} onPress={() => setReporting(true)} style={({ pressed }) => [styles.report, pressed && styles.pressed]}>
        <Icon name="flag" size={16} color="ink600" />
        <Text variant="body" color="ink600">
          {t('report.summary')}
        </Text>
      </Pressable>
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="SLOT" targetId={e.id} />
    </Screen>
  );
}

const HERO_HEIGHT = 290;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { width: '100%', overflow: 'hidden' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: 'linear-gradient(to bottom, rgba(21, 23, 59, 0.5) 0%, rgba(21, 23, 59, 0) 100%)' },
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: `linear-gradient(to bottom, ${colors.paper} 0%, ${colors.paper} 55%, rgba(255, 255, 255, 0) 100%)` },
  overlay: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlayRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // 그림 위의 흰 동그라미(터치 영역 44)
  circle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255, 255, 255, 0.94)', boxShadow: shadow.float },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { marginBottom: 4 },
  operator: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  gap12: { marginTop: 12 },
  shareNote: { marginTop: 6 },
  pressed: { opacity: 0.6 },
  info: { marginTop: 18, borderRadius: 20, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 4 },
  infoRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  infoIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.surface },
  infoText: { flex: 1, gap: 1 },
  infoLine: { height: StyleSheet.hairlineWidth, marginLeft: 48, backgroundColor: tint(0.14) },
  nearby: { marginBottom: 2 },
  intro: { marginTop: 18 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  section: { marginTop: 28 },
  mapNote: { marginTop: 6 },
  rules: { gap: 6 },
  rule: { flexDirection: 'row', gap: 8 },
  bullet: { width: 5, height: 5, borderRadius: 2.5, marginTop: 9, backgroundColor: colors.ink500 },
  ruleText: { flex: 1 },
  report: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, borderRadius: radius.md, backgroundColor: tint(0.05), paddingHorizontal: 14 },
  footerRow: { flexDirection: 'row', gap: 10 },
  dirButton: { width: 128 },
  // 아래에 붙는 보조 버튼은 뒤의 글자가 비치지 않게 불투명한 면을 쓴다
  solid: { backgroundColor: colors.night100 },
});
