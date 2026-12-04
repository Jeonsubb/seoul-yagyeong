// 거점 소개(/places/{id}). 콘텐츠 상세의 장소 이름에서 들어온다. 소개, 지금의 혼잡도·날씨, 위치, 이용 안내, 연결된 상권의 야간 입지 점수, 최근 리뷰.
import { formatKstDate } from '@shared/time';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { API_URL, isApiError } from '@/api/client';
import { Card, Divider, Icon, Notice, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { useMeta, usePlace } from '@/features/citizen/api';
import { MapBox } from '@/features/citizen/MapBox';
import { ReportSheet } from '@/features/citizen/ReportSheet';
import { bandKey } from '@/features/citizen/scoreParts';
import { DataStampLine, ErrorNote, LiveLine, Loading, RowLink, SectionTitle, Stars } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { colors, layout, radius, tint } from '@/theme';

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { data: p, error, isPending, refetch } = usePlace(id);
  const meta = useMeta();
  const [reporting, setReporting] = useState(false);

  if (!p) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen backLabel={t('m.common.back')}>
        {isPending ? (
          <Loading />
        ) : (
          <Card>{notFound ? <YachiNote expression="sleepy" title={t('notFound.title')} body={t('notFound.body')} label={t('pamini.sleepy')} /> : <ErrorNote error={error} onRetry={() => void refetch()} />}</Card>
        )}
      </Screen>
    );
  }

  const rules = [t('event.rule.closing', { text: p.rules.closing }), t('event.rule.noise', { text: p.rules.noise }), p.rules.cleanliness, p.rules.etc].filter((v): v is string => !!v);

  return (
    <Screen title={p.name} titleAccessory={p.isSample ? <SampleBadge /> : undefined} subtitle={p.address} backLabel={t('m.common.back')}>
      {p.isSample ? (
        <Notice tone="sample" style={styles.sample}>
          {t('m.place.sampleNotice')}
        </Notice>
      ) : null}

      {p.photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.photos}>
          {p.photos.map((ph) => (
            <Image key={ph.id} source={{ uri: `${API_URL}${ph.url}` }} accessibilityLabel={ph.alt ?? p.name} style={styles.photo} />
          ))}
        </ScrollView>
      ) : null}

      <Text variant="lead" color="ink800">
        {p.description}
      </Text>

      <Card style={styles.gap16}>
        <Text variant="caption" weight="semibold" color="ink600" style={styles.nearby}>
          {t('event.nearbyNow')}
        </Text>
        <LiveLine live={p.live} />
      </Card>

      <SectionTitle style={styles.section}>{t('event.location')}</SectionTitle>
      <MapBox ariaLabel={t('event.mapAria', { place: p.name })} pins={[{ id: p.id, lat: p.lat, lng: p.lng, title: p.name, description: p.address }]} height={220} singleDelta={0.012} showLocate />
      {p.isSample ? (
        <Text variant="caption" color="ink500" style={styles.note}>
          {t('event.sampleLocation')}
        </Text>
      ) : null}

      <SectionTitle style={styles.section}>{t('event.rules')}</SectionTitle>
      <View style={styles.rules}>
        {rules.map((line) => (
          <View key={line} style={styles.rule}>
            <View style={styles.bullet} />
            <Text variant="body" color="ink800" style={styles.ruleText}>
              {line}
            </Text>
          </View>
        ))}
      </View>

      {p.nightScore ? (
        <Card flush style={styles.section}>
          <RowLink
            icon="chart"
            title={t('m.score.title')}
            sub={`${t('m.score.points', { n: p.nightScore.score.toFixed(0) })} · ${t(bandKey(p.nightScore.band))}`}
            onPress={() => router.push({ pathname: '/score/[trdarCd]', params: { trdarCd: p.nightScore!.trdarCd } })}
          />
        </Card>
      ) : null}

      {p.reviews.length ? (
        <>
          <SectionTitle
            style={styles.section}
            right={
              p.rating.recentAvg != null ? (
                <View style={styles.rating}>
                  <Stars value={p.rating.recentAvg} />
                  <Text variant="label" color="ink600" tabular>
                    {p.rating.recentAvg} ({p.rating.recentCount})
                  </Text>
                </View>
              ) : undefined
            }
          >
            {t('m.place.reviews')}
          </SectionTitle>
          <Card flush>
            {p.reviews.slice(0, 3).map((r, i) => (
              <View key={r.id}>
                {i > 0 ? <Divider inset={16} /> : null}
                <View style={styles.review}>
                  <View style={styles.reviewHead}>
                    <Stars value={r.rating} size={12} />
                    <Text variant="caption" color="ink600" style={styles.reviewMeta}>
                      {r.authorName} · {formatKstDate(new Date(r.createdAt), locale)}
                    </Text>
                    {r.isSample ? <SampleBadge label={t('sample.short')} /> : null}
                  </View>
                  <Text variant="body" color="ink800">
                    {r.comment}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <DataStampLine stamp={meta.data?.dataStamp} show={['realtime']} style={styles.section} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('report.summary')} onPress={() => setReporting(true)} style={({ pressed }) => [styles.report, pressed && styles.pressed]}>
        <Icon name="flag" size={16} color="ink600" />
        <Text variant="body" color="ink600">
          {t('report.summary')}
        </Text>
      </Pressable>
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="PLACE" targetId={p.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sample: { marginBottom: 16 },
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0, marginBottom: 16 },
  photos: { paddingHorizontal: layout.gutter, gap: 8 },
  photo: { width: 240, height: 160, borderRadius: radius.lg, backgroundColor: tint(0.08) },
  gap16: { marginTop: 16 },
  nearby: { marginBottom: 6 },
  section: { marginTop: 24 },
  note: { marginTop: 6 },
  rules: { gap: 6 },
  rule: { flexDirection: 'row', gap: 8 },
  bullet: { width: 5, height: 5, borderRadius: 2.5, marginTop: 9, backgroundColor: colors.ink500 },
  ruleText: { flex: 1 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  review: { paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  reviewHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  reviewMeta: { flexShrink: 1 },
  report: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, borderRadius: radius.md, backgroundColor: tint(0.05), paddingHorizontal: 14 },
  pressed: { opacity: 0.6 },
});
