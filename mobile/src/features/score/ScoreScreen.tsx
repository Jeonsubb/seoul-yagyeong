// 야간 입지 점수. 자치구와 업종으로 걸러, 밤 수요에 비해 열린 곳이 부족한 상권을 지도와 순위로 보여 준다.
// 셀러와 호스트의 "입지 점수" 탭(app/(seller)/score.tsx, app/(host)/score.tsx)이 같은 화면을 쓴다.
// 점수는 API가 준 값 그대로다. "점수가 높아도 매출을 보장하지 않는다"는 안내를 항상 함께 보인다.
// 점수의 부품과 API는 상권 상세(/score/[trdarCd])와 함께 features/citizen에 있다(시민의 거점 화면에서도 상세를 연다).
import { DISTRICTS } from '@shared/districts';
import type { ScoreCategory } from '@shared/domain/score';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Button, Card, Chip, Notice, Screen, Segment, Text, YachiNote } from '@/components';
import { useMeta, useScoreList } from '@/features/citizen/api';
import { MapBox } from '@/features/citizen/MapBox';
import { categoryKey, SCORE_CATEGORY_KEYS, SCORE_HEX, ScoreLamp, ScoreLegend } from '@/features/citizen/scoreParts';
import { Collapsible, DataStampLine, ErrorNote, Loading, SectionTitle, YachiTalk } from '@/features/citizen/ui';
import { useT } from '@/i18n';
import { colors, layout, tint } from '@/theme';

/** 지도에 그리는 원의 상한. 서울 전체(약 1,650곳)를 모두 그리면 지도가 느려져서 점수가 높은 곳부터 그린다 */
const MAX_CIRCLES = 300;

export function ScoreScreen() {
  const t = useT();
  const router = useRouter();
  const [gu, setGu] = useState('');
  const [category, setCategory] = useState<ScoreCategory>('ALL');
  const [includeWeak, setIncludeWeak] = useState(false);
  const { data, error, isPending, isPlaceholderData, refetch } = useScoreList({ gu, category, includeWeak });
  const meta = useMeta();

  const points = data?.points ?? [];
  const top = data?.top ?? [];
  const drawn = points.length > MAX_CIRCLES ? [...points].sort((a, b) => b.score - a.score).slice(0, MAX_CIRCLES) : points;
  const where = gu || t('m.score.filter.allSeoul');
  const filtered = gu !== '' || category !== 'ALL' || includeWeak;
  const openDetail = (cd: string) => router.push({ pathname: '/score/[trdarCd]', params: { trdarCd: cd, cat: category } });

  return (
    <Screen title={t('m.score.title')} subtitle={t('m.score.desc')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.guRow} accessibilityRole="radiogroup" accessibilityLabel={t('m.score.filter.gu')}>
        <Chip label={t('m.score.filter.allSeoul')} selected={gu === ''} onPress={() => setGu('')} />
        {DISTRICTS.map((d) => (
          <Chip key={d} label={d} selected={gu === d} onPress={() => setGu(d)} />
        ))}
      </ScrollView>
      <Segment
        value={category}
        onChange={setCategory}
        accessibilityLabel={t('m.score.filter.category')}
        options={SCORE_CATEGORY_KEYS.map((c) => ({ value: c, label: t(categoryKey(c)) }))}
        style={styles.category}
      />
      <View style={styles.weakRow}>
        <Text variant="label" color="ink700" style={styles.weakText}>
          {t('m.score.filter.weak')}
        </Text>
        <Switch
          accessibilityLabel={t('m.score.filter.weak')}
          value={includeWeak}
          onValueChange={setIncludeWeak}
          trackColor={{ false: tint(0.2), true: colors.night700 }}
          thumbColor={colors.surface}
          ios_backgroundColor={tint(0.2)}
        />
      </View>

      {/* 점수가 높아도 매출을 보장하지 않는다는 안내는 접지 않고 항상 보인다 */}
      <Notice style={styles.caveat}>{t('m.score.caveat')}</Notice>

      {!data ? (
        isPending ? (
          <Loading />
        ) : (
          <Card style={styles.block}>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )
      ) : points.length === 0 ? (
        <YachiNote expression="sleepy" title={t('m.score.empty.title')} body={t('m.score.empty.body')} label={t('pamini.sleepy')} />
      ) : (
        <View style={isPlaceholderData ? styles.stale : undefined}>
          <Text variant="label" color="ink700" style={styles.summary}>
            <Text variant="label" weight="bold">
              {where}
            </Text>{' '}
            · {t(categoryKey(data.category))} · {t('m.score.summary', { n: points.length.toLocaleString('ko-KR') })}
          </Text>
          <ScoreLegend />
          <MapBox
            style={styles.map}
            ariaLabel={t('m.score.mapAria')}
            height={320}
            circles={drawn.map((p) => ({ id: p.trdarCd, lat: p.lat, lng: p.lng, radiusM: p.radiusM, color: SCORE_HEX[p.band] }))}
            pins={top.map((p, i) => ({
              id: p.trdarCd,
              lat: p.lat,
              lng: p.lng,
              title: `${i + 1}. ${p.name}`,
              description: `${t('m.score.points', { n: p.score.toFixed(0) })}, ${t(`m.score.band.${p.band}`)}`,
              label: String(i + 1),
              onPress: () => openDetail(p.trdarCd),
            }))}
          />
          <Text variant="caption" color="ink500" style={styles.mapHint}>
            {t('m.score.mapHint')}
            {points.length > MAX_CIRCLES ? ` ${t('m.score.mapCapped', { n: MAX_CIRCLES })}` : ''}
          </Text>

          <SectionTitle style={styles.section}>{t('m.score.top.title', { n: top.length })}</SectionTitle>
          {top[0] ? (
            <YachiTalk expression="excited" size={60} style={styles.say}>
              {t('m.score.top.say', { where: gu || t('m.score.top.seoul'), name: top[0].name })}
            </YachiTalk>
          ) : null}
          <View style={styles.list}>
            {top.map((p, i) => (
              <Card
                key={p.trdarCd}
                flush
                accessibilityRole="link"
                accessibilityLabel={`${i + 1}, ${p.name}, ${p.gu} ${p.type}, ${t('m.score.points', { n: p.score.toFixed(0) })}, ${t(`m.score.band.${p.band}`)}${p.weak ? `, ${t('m.score.weak')}` : ''}`}
                onPress={() => openDetail(p.trdarCd)}
              >
                <View style={styles.row}>
                  <Text variant="label" weight="bold" color="ink600" tabular align="center" style={styles.rank}>
                    {i + 1}
                  </Text>
                  <View style={styles.rowText}>
                    <Text variant="lead" weight="semibold" numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text variant="caption" color="ink600" numberOfLines={1}>
                      {p.gu} · {p.type}
                      {p.weak ? ` · ${t('m.score.weak')}` : ''}
                    </Text>
                  </View>
                  <ScoreLamp score={p.score} band={p.band} size={38} />
                </View>
              </Card>
            ))}
          </View>
          {data.rankedCount > top.length ? (
            <Text variant="caption" color="ink500" style={styles.mapHint}>
              {t('m.score.top.only20')}
            </Text>
          ) : null}
        </View>
      )}

      <View style={styles.section}>
        <Collapsible title={t('m.score.howto.title')}>
          <Text variant="label" color="ink700">
            {t('m.score.howto.nightStores')}
          </Text>
          <Text variant="label" color="ink700">
            {t('m.score.howto.percentile')}
          </Text>
        </Collapsible>
      </View>
      <DataStampLine stamp={meta.data?.dataStamp} show={['quarterly', 'realtime']} style={styles.stamp} />
      {filtered ? (
        <Button
          small
          block={false}
          variant="ghost"
          title={t('m.score.filter.reset')}
          onPress={() => {
            setGu('');
            setCategory('ALL');
            setIncludeWeak(false);
          }}
          style={styles.reset}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  guRow: { paddingHorizontal: layout.gutter, gap: 8 },
  category: { marginTop: 12 },
  weakRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  weakText: { flex: 1 },
  caveat: { marginTop: 8, marginBottom: 16 },
  block: { marginTop: 4 },
  stale: { opacity: 0.5 },
  summary: { marginBottom: 8 },
  map: { marginTop: 10 },
  mapHint: { marginTop: 6 },
  section: { marginTop: 28 },
  say: { marginBottom: 12 },
  list: { gap: 8 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rank: { width: 24 },
  rowText: { flex: 1, gap: 1 },
  stamp: { marginTop: 16 },
  reset: { marginTop: 8, paddingHorizontal: 0 },
});
