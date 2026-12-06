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
import { Button, Card, Chip, GlassBar, Icon, NightArt, SampleBadge, Screen, Text, YachiNote, Day, NIGHT, useNightTheme } from '@/components';
import { useEvent, useMeta, usePlace } from '@/features/citizen/api';
import { FavoriteButton } from '@/features/citizen/EventCard';
import { MapBox } from '@/features/citizen/MapBox';
import { ReportSheet } from '@/features/citizen/ReportSheet';
import { Collapsible, DataStampLine, ErrorNote, LiveLine, Loading, Stars, useNow } from '@/features/citizen/ui';
import { ShopList } from '@/features/citizen/Shops';
import { WeatherAlertBanner } from '@/features/safety/WeatherAlert';
import { useLocale, useT } from '@/i18n';
import { durationText } from '@/lib/dates';
import { openDirections } from '@/lib/maps';
import { colors, shadow } from '@/theme';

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
  const night = useNightTheme();
  // 거점의 첫 사진(있으면 큰 그림 대신 쓴다)
  const photo = usePlace(e?.place.id ?? '').data?.photos[0];
  // 큰 그림 위에서는 상태 표시줄 글자를 흰색으로, 본문이 위로 올라오면 다시 남색으로 둔다. 화면을 떠나면 되돌린다
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!e) return undefined;
      setStatusBarStyle(scrolledRef.current && !night ? 'dark' : 'light');
      return () => setStatusBarStyle(night ? 'light' : 'dark');
    }, [e, night]),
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
      {/* 그림이 본문 쪽으로 녹아든다: 아래쪽 절반에 흰색으로 옅어지는 띠를 깐다 */}
      <View pointerEvents="none" style={[styles.melt, night && styles.meltNight]} />
    </View>
  );

  // 그림 위에 떠 있는 동그란 버튼: 뒤로, 공유, 찜. 본문이 위로 올라오면 상태 표시줄 뒤에 흰 띠를 깐다
  const overlay = (
    <>
      {scrolled ? <View pointerEvents="none" style={[styles.statusBand, night && styles.statusBandNight, { height: insets.top + 64 }]} /> : null}
      <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + 6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={() => (router.canGoBack() ? router.back() : goHome())} style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
          <Day>
            <Icon name="back" size={22} strokeWidth={2.4} color="ink900" />
          </Day>
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('share.button')} onPress={() => void share()} style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
            <Day>
              <Icon name="share" size={20} strokeWidth={2.1} color="ink900" />
            </Day>
          </Pressable>
          <View style={styles.circle}>
            <Day>
              <FavoriteButton id={e.id} title={e.title} compact />
            </Day>
          </View>
        </View>
      </View>
    </>
  );

  return (
    <Screen
      hero={hero}
      heroStyle="blend"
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
      // 아래에 붙는 버튼: 길 찾기와, 오늘 밤 열리는 콘텐츠면 현장 QR로 방문 확인. 노란 버튼은 하나만 둔다
      footer={
        <GlassBar radius={26} style={styles.footerBar} dark={night}>
          <Button variant={tonight ? 'secondary' : 'primary'} title={t('m.event.directions')} onPress={directions} style={tonight ? [styles.dirButton, night ? styles.solidNight : styles.solid] : styles.flex} />
          {tonight ? <Button title={t('m.event.checkin')} icon={<Icon name="qr" size={20} />} onPress={() => router.push('/scan')} style={styles.flex} /> : null}
        </GlassBar>
      }
    >
      <View style={styles.chips}>
        {e.bucket === 'NOW' ? <Chip tone="night" label={t('bucket.NOW')} /> : null}
        <Chip label={t(`contentType.${e.typeKey}`)} />
        {e.ended ? <Chip label={t('event.ended')} /> : null}
        {e.sample ? <SampleBadge /> : null}
      </View>
      <Text variant="hero" accessibilityRole="header" style={styles.title}>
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

      {/* 언제·어디·지금: 상자 없이 글자 크기로만 구분한다 */}
      <View style={styles.facts}>
        <View style={styles.fact} accessible accessibilityLabel={`${t('m.event.when')}, ${when}${whenSub ? `, ${whenSub}` : ''}`}>
          <Text variant="caption" weight="bold" color="night700" style={styles.factLabel}>
            {t('m.event.when')}
          </Text>
          <View style={styles.factBody}>
            <Text variant="lead" weight="bold" tabular>
              {when}
            </Text>
            {whenSub ? (
              <Text variant="label" color="ink600" tabular>
                {whenSub}
              </Text>
            ) : null}
          </View>
        </View>
        <Pressable accessibilityRole="link" accessibilityLabel={`${t('m.event.where')}, ${e.place.name}, ${e.place.address}`} onPress={() => router.push(`/places/${e.place.id}`)} style={({ pressed }) => [styles.fact, pressed && styles.pressed]}>
          <Text variant="caption" weight="bold" color="night700" style={styles.factLabel}>
            {t('m.event.where')}
          </Text>
          <View style={styles.factBody}>
            <Text variant="lead" weight="bold">
              {e.place.name}
            </Text>
            <Text variant="label" color="ink600" numberOfLines={1}>
              {e.place.address}
            </Text>
          </View>
          <Icon name="chevron" size={16} color="ink300" />
        </Pressable>
        {e.live ? (
          <View style={styles.fact}>
            <Text variant="caption" weight="bold" color="night700" style={styles.factLabel}>
              {t('m.event.nowLabel')}
            </Text>
            <View style={styles.factBody}>
              <LiveLine live={e.live} />
            </View>
          </View>
        ) : null}
      </View>

      {/* 운영 시간에 비·눈·한파 예보가 있으면 우천 계획과 함께 알린다 */}
      {e.weatherAlert && !e.ended ? <WeatherAlertBanner alert={e.weatherAlert} rainPlan={e.rainPlan} style={styles.alert} /> : null}

      {/* 근처 가게: 도장을 쿠폰으로 바꿔 쓸 수 있는 참여 상점 */}
      <ShopList shops={e.shops} />

      {/* 소개·위치·이용 안내는 접어 둔다(화면에 글을 늘어놓지 않는다) */}
      <View style={styles.more}>
        <Collapsible title={t('m.event.more')}>
          <Text variant="body" color="ink800">
            {e.intro}
          </Text>
          <View style={styles.tags}>
            <Chip label={`${t('age.target')}: ${e.ages.length ? e.ages.map((a) => t(`age.${a}`)).join(' · ') : t('age.all')}`} />
          </View>
          {e.portfolioUrl ? <Button small block={false} variant="secondary" title={t('event.portfolio')} onPress={() => void Linking.openURL(e.portfolioUrl!).catch(() => undefined)} /> : null}
          <MapBox ariaLabel={t('event.mapAria', { place: e.place.name })} pins={[{ id: e.place.id, lat: e.place.lat, lng: e.place.lng, title: e.place.name, description: e.place.address }]} height={180} singleDelta={0.012} />
          <View style={styles.rules}>
            {[t('event.rule.closing', { text: e.place.rules.closing }), t('event.rule.noise', { text: e.place.rules.noise }), ...(e.rainPlan ? [t(`rain.${e.rainPlan}`)] : [])].map((line) => (
              <View key={line} style={styles.rule}>
                <View style={styles.bullet} />
                <Text variant="label" color="ink700" style={styles.ruleText}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
          <DataStampLine stamp={meta.data?.dataStamp} show={['realtime']} />
          <Pressable accessibilityRole="button" accessibilityLabel={t('report.summary')} onPress={() => setReporting(true)} style={({ pressed }) => [styles.report, pressed && styles.pressed]}>
            <Icon name="flag" size={16} color="ink600" />
            <Text variant="label" color="ink600">
              {t('report.summary')}
            </Text>
          </Pressable>
        </Collapsible>
      </View>
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="SLOT" targetId={e.id} />
    </Screen>
  );
}

const HERO_HEIGHT = 330;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { width: '100%', overflow: 'hidden' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: 'linear-gradient(to bottom, rgba(21, 23, 59, 0.5) 0%, rgba(21, 23, 59, 0) 100%)' },
  meltNight: { backgroundImage: `linear-gradient(to bottom, rgba(15, 17, 48, 0) 0%, rgba(15, 17, 48, 0.72) 55%, ${NIGHT.paper} 100%)` },
  melt: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%', backgroundImage: `linear-gradient(to bottom, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.72) 55%, ${colors.paper} 100%)` },
  statusBandNight: { backgroundImage: `linear-gradient(to bottom, ${NIGHT.paper} 0%, ${NIGHT.paper} 55%, rgba(15, 17, 48, 0) 100%)` },
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundImage: `linear-gradient(to bottom, ${colors.paper} 0%, ${colors.paper} 55%, rgba(255, 255, 255, 0) 100%)` },
  overlay: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlayRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // 그림 위의 흰 동그라미(터치 영역 44)
  circle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255, 255, 255, 0.94)', boxShadow: shadow.float },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { fontSize: 30, lineHeight: 37, marginBottom: 4 },
  operator: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  shareNote: { marginTop: 6 },
  pressed: { opacity: 0.6 },
  facts: { marginTop: 22, gap: 16 },
  alert: { marginTop: 18 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  factLabel: { width: 34, paddingTop: 5 },
  factBody: { flex: 1, gap: 1 },
  more: { marginTop: 26 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rules: { gap: 4 },
  rule: { flexDirection: 'row', gap: 8 },
  bullet: { width: 4, height: 4, borderRadius: 2, marginTop: 8, backgroundColor: colors.ink500 },
  ruleText: { flex: 1 },
  report: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  // 아래 버튼: 떠 있는 유리 바
  footerBar: { flexDirection: 'row', gap: 9, padding: 9 },
  dirButton: { width: 112 },
  solid: { backgroundColor: colors.night100 },
  solidNight: { backgroundColor: NIGHT.raised },
});
