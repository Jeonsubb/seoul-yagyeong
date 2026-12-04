// 콘텐츠 상세(/events/{슬롯 id}). 유형·예시 표시·추천 연령대, 제목, 셀러와 별점, 일시와 장소,
// 지금 이 근처의 혼잡도·날씨(기준 시각과 출처), 소개, 위치, 이용 안내, 찜·공유, 신고.
import { startsInLabel } from '@shared/domain/tonight';
import { formatKstRange } from '@shared/time';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { API_URL, isApiError } from '@/api/client';
import { useAppRole, useGoHome } from '@/auth/roles';
import { Button, Card, Chip, Divider, Icon, Notice, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { useEvent, useMeta } from '@/features/citizen/api';
import { FavoriteButton } from '@/features/citizen/EventCard';
import { MapBox } from '@/features/citizen/MapBox';
import { ReportSheet } from '@/features/citizen/ReportSheet';
import { DataStampLine, ErrorNote, LiveLine, Loading, SectionTitle, Stars, useNow } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { colors, radius, tint } from '@/theme';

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

  const share = async () => {
    setShareFailed(false);
    try {
      // 웹의 같은 화면 주소를 함께 보낸다(앱이 없는 사람도 열 수 있게)
      await Share.share({ title: `${e.title} · ${t('brand')}`, message: `${e.title} · ${t('brand')}\n${t('event.shareText', { place: e.place.name, when })}\n${API_URL}/events/${e.id}` });
    } catch {
      setShareFailed(true);
    }
  };

  return (
    <Screen
      backLabel={backLabel}
      // 오늘 밤 열리는 콘텐츠에서는 현장 QR을 바로 찍을 수 있게 주요 버튼을 아래에 붙인다
      footer={tonight ? <Button title={t('m.scan.title')} icon={<Icon name="qr" size={20} />} onPress={() => router.push('/scan')} /> : undefined}
    >
      <View style={styles.chips}>
        <Chip label={t(`contentType.${e.typeKey}`)} />
        {e.bucket === 'NOW' ? <Chip tone="night" label={t('bucket.NOW')} /> : null}
        {e.bucket === 'SOON' ? <Chip tone="lamp" label={startsInLabel(now, start, locale)} /> : null}
        {e.ended ? <Chip label={t('event.ended')} /> : null}
        {e.sample ? <SampleBadge /> : null}
        <Chip label={`${t('age.target')}: ${e.ages.length ? e.ages.map((a) => t(`age.${a}`)).join(' · ') : t('age.all')}`} />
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

      {e.sample ? (
        <Notice tone="sample" style={styles.gap12}>
          {t('event.sampleNotice')}
        </Notice>
      ) : null}

      <View style={styles.actions}>
        <FavoriteButton id={e.id} title={e.title} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('share.button')} onPress={() => void share()} style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}>
          <Icon name="share" size={20} color="ink900" />
          <Text variant="body" weight="semibold">
            {t('share.button')}
          </Text>
        </Pressable>
      </View>
      {shareFailed ? (
        <Text variant="caption" color="danger" style={styles.shareNote} accessibilityLiveRegion="polite">
          {t('m.share.failed')}
        </Text>
      ) : null}

      <Card style={styles.gap16}>
        <View style={styles.infoRow}>
          <Icon name="clock" size={18} color="lamp500" />
          <Text variant="lead" tabular style={styles.infoText}>
            {when}
          </Text>
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${e.place.name}, ${e.place.address}`}
          onPress={() => router.push(`/places/${e.place.id}`)}
          style={({ pressed }) => [styles.infoRow, styles.placeRow, pressed && styles.pressed]}
        >
          <View style={styles.pinIcon}>
            <Icon name="pin" size={18} color="lamp500" />
          </View>
          <View style={styles.infoText}>
            <Text variant="lead" weight="semibold">
              {e.place.name}
            </Text>
            <Text variant="label" color="ink600">
              {e.place.address}
            </Text>
          </View>
          <Icon name="chevron" size={18} color="ink300" />
        </Pressable>
        <Divider />
        <Text variant="caption" weight="semibold" color="ink600" style={styles.nearby}>
          {t('event.nearbyNow')}
        </Text>
        <LiveLine live={e.live} />
      </Card>

      <SectionTitle style={styles.section}>{t('event.intro')}</SectionTitle>
      <Text variant="lead" color="ink800">
        {e.intro}
      </Text>
      {e.portfolioUrl ? (
        <Button small block={false} variant="secondary" title={t('event.portfolio')} onPress={() => void Linking.openURL(e.portfolioUrl!).catch(() => undefined)} style={styles.gap12} />
      ) : null}

      <SectionTitle style={styles.section}>{t('event.location')}</SectionTitle>
      <MapBox ariaLabel={t('event.mapAria', { place: e.place.name })} pins={[{ id: e.place.id, lat: e.place.lat, lng: e.place.lng, title: e.place.name, description: e.place.address }]} height={220} singleDelta={0.012} showLocate />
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

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 8 },
  title: { marginBottom: 4 },
  operator: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  gap12: { marginTop: 12 },
  gap16: { marginTop: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 16 },
  shareButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.md, backgroundColor: tint(0.14), paddingHorizontal: 14 },
  shareNote: { marginTop: 6 },
  pressed: { opacity: 0.6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  placeRow: { minHeight: 44, alignItems: 'flex-start', marginTop: 10, marginBottom: 12 },
  pinIcon: { marginTop: 3 },
  infoText: { flex: 1 },
  nearby: { marginTop: 12, marginBottom: 6 },
  section: { marginTop: 24 },
  mapNote: { marginTop: 6 },
  rules: { gap: 6 },
  rule: { flexDirection: 'row', gap: 8 },
  bullet: { width: 5, height: 5, borderRadius: 2.5, marginTop: 9, backgroundColor: colors.ink500 },
  ruleText: { flex: 1 },
  report: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, borderRadius: radius.md, backgroundColor: tint(0.05), paddingHorizontal: 14 },
});
