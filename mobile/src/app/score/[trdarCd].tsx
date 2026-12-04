// 상권 점수 상세(/score/{상권 코드}?cat=업종). 점수와 그 근거(야간 수요, 공급 부족, 소비 격차, 계산식의 입력값)를 API가 준 값 그대로 보여 준다.
import type { ScoreCategory } from '@shared/domain/score';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isApiError } from '@/api/client';
import { useAppRole } from '@/auth/roles';
import { Button, Card, Divider, Notice, Screen, Segment, Text, YachiNote } from '@/components';
import { useMeta, useScoreDetail } from '@/features/citizen/api';
import { MapBox } from '@/features/citizen/MapBox';
import { bandKey, categoryKey, HourlyChart, SCORE_CATEGORY_KEYS, SCORE_HEX, ScoreRing } from '@/features/citizen/scoreParts';
import { Collapsible, DataStampLine, ErrorNote, Loading, MeterRow, SectionTitle } from '@/features/citizen/ui';
import { useT } from '@/i18n';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const num = (v: number) => v.toLocaleString('ko-KR');
const isCategory = (v: unknown): v is ScoreCategory => SCORE_CATEGORY_KEYS.includes(v as ScoreCategory);

export default function ScoreDetailScreen() {
  const params = useLocalSearchParams<{ trdarCd: string; cat?: string }>();
  const t = useT();
  const router = useRouter();
  // 셀러·호스트는 입지 점수 탭에서, 시민은 거점 화면의 점수 줄에서 연다
  const role = useAppRole();
  const seller = role === 'seller';
  const backLabel = role === 'citizen' ? t('m.common.back') : t('nav.score');
  const [category, setCategory] = useState<ScoreCategory>(isCategory(params.cat) ? params.cat : 'ALL');
  const { data, error, isPending, isPlaceholderData, refetch } = useScoreDetail(params.trdarCd, category);
  const meta = useMeta();

  if (!data) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen backLabel={backLabel}>
        {isPending ? (
          <Loading />
        ) : notFound ? (
          <Card>
            <YachiNote expression="sleepy" title={t('m.score.detail.notFound')} label={t('pamini.sleepy')} />
          </Card>
        ) : (
          <Card>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )}
      </Screen>
    );
  }

  const { area } = data;
  const catLabel = t(categoryKey(category));
  const subtitle = `${area.gu} ${area.dong} · ${area.type} · ${t('m.score.detail.area', { n: num(Math.round(area.areaSqm)) })}`;
  const picker = (
    <Segment
      value={category}
      onChange={setCategory}
      accessibilityLabel={t('m.score.filter.category')}
      options={SCORE_CATEGORY_KEYS.map((c) => ({ value: c, label: t(categoryKey(c)) }))}
      style={styles.picker}
    />
  );

  if (!data.scored) {
    return (
      <Screen title={area.name} subtitle={subtitle} backLabel={backLabel}>
        {picker}
        <Notice tone="warn">{t('m.score.detail.unscored')}</Notice>
        <DataStampLine stamp={meta.data?.dataStamp} show={['quarterly']} style={styles.stamp} />
      </Screen>
    );
  }

  const c = data.components;
  const { band, score, liveAdj, formula } = data;
  const hasSales = data.hourly ? data.hourly.salesSharePct.some((v) => v != null && v > 0) : false;

  return (
    <Screen title={area.name} subtitle={subtitle} backLabel={backLabel} contentStyle={isPlaceholderData ? styles.stale : undefined}>
      {picker}

      <Card style={styles.scoreCard}>
        <ScoreRing score={score} band={band} />
        <View style={styles.scoreText}>
          <Text variant="label" weight="semibold" color="ink600" accessibilityRole="header">
            {t('m.score.detail.heading', { cat: catLabel })}
          </Text>
          <View style={styles.scoreLine}>
            <Text weight="heavy" tabular style={styles.scoreNumber}>
              {score.toFixed(0)}
            </Text>
            <Text variant="label" color="ink600">
              / 100
            </Text>
          </View>
          <View style={styles.bandLine}>
            <View style={[styles.bandDot, { backgroundColor: SCORE_HEX[band] }]} />
            <Text variant="label" weight="bold">
              {t(bandKey(band))}
            </Text>
          </View>
          <Text variant="body" color="ink800" style={styles.say}>
            “{t(`m.score.say.${band}`)}”
          </Text>
        </View>
      </Card>

      {/* 점수가 높아도 매출을 보장하지 않는다는 안내는 줄이지 않는다 */}
      <Notice style={styles.gap12}>{t('m.score.caveat')}</Notice>

      {c.flags.noSales ? (
        <Notice tone="warn" style={styles.gap12}>
          {t('m.score.flag.noSales', { cat: catLabel })}
        </Notice>
      ) : c.flags.lowSample ? (
        <Notice tone="warn" style={styles.gap12}>
          {t('m.score.flag.lowSample', { n: c.supply.stores })}
        </Notice>
      ) : null}

      <SectionTitle style={styles.section}>{t('m.score.why.title')}</SectionTitle>
      <Card style={styles.meters}>
        <MeterRow label={t('m.score.why.demand')} value={c.demand.pct} figure={t('m.score.points', { n: c.demand.pct.toFixed(0) })}>
          {t('m.score.why.demand.detail', { pop: num(c.demand.nightPop), density: num(c.demand.densityPerHa) })}
        </MeterRow>
        <Divider />
        <MeterRow label={t('m.score.why.supply')} value={c.supply.pct} figure={t('m.score.points', { n: c.supply.pct.toFixed(0) })}>
          {c.flags.noSales ? t('m.score.why.neutral') : t('m.score.why.supply.detail', { stores: c.supply.nightStores.toFixed(1), per: c.supply.per10k.toFixed(2) })}
        </MeterRow>
        <Divider />
        <MeterRow label={t('m.score.why.gap')} value={c.gap.pct} figure={t('m.score.points', { n: c.gap.pct.toFixed(0) })}>
          {c.gap.nightSalesShare == null
            ? t('m.score.why.neutral')
            : t('m.score.why.gap.detail', { pop: pct(c.demand.nightPopShare), sales: pct(c.gap.nightSalesShare), diff: `${c.gap.diff >= 0 ? '+' : ''}${(c.gap.diff * 100).toFixed(1)}` })}
        </MeterRow>
      </Card>

      <View style={styles.gap12}>
        <Collapsible
          title={t('m.score.formula.title')}
          right={`√(${c.demand.pct.toFixed(0)} × ${c.shortage.toFixed(0)}) ${liveAdj ? `${liveAdj > 0 ? '+' : '−'} ${Math.abs(liveAdj)} ` : ''}= ${score.toFixed(1)}`}
        >
          <FormulaRow label={t('m.score.formula.shortage', { ws: formula.weightSupply, wg: formula.weightGap })} value={c.shortage.toFixed(1)} />
          <FormulaRow label={t('m.score.formula.base')} value={c.base.toFixed(1)} />
          <FormulaRow label={t('m.score.formula.live')} value={`${liveAdj > 0 ? '+' : ''}${liveAdj}`} />
          <Text variant="label" color="ink600">
            {c.live == null
              ? t('m.score.formula.live.none')
              : c.live.applied
                ? t('m.score.formula.live.applied', { name: c.live.hotspotName, m: num(c.live.distanceM), n: c.live.samples })
                : t('m.score.formula.live.pending', { name: c.live.hotspotName, m: num(c.live.distanceM), n: c.live.samples, min: formula.liveMinSamples })}
          </Text>
          <Divider />
          <FormulaRow label={t('m.score.formula.final')} value={score.toFixed(1)} strong />
          <Text variant="caption" color="ink500">
            {t('m.score.howto.percentile')}
          </Text>
        </Collapsible>
      </View>

      {data.hourly ? (
        <>
          <SectionTitle style={styles.section}>{t('m.score.hourly.title')}</SectionTitle>
          <Card>
            <HourlyChart
              bands={data.hourly.bands}
              pop={data.hourly.popSharePct}
              sales={hasSales ? data.hourly.salesSharePct : null}
              popLabel={t('m.score.hourly.pop')}
              salesLabel={t('m.score.hourly.sales', { cat: catLabel })}
            />
            <Text variant="caption" color="ink600" style={styles.chartNote}>
              {t('m.score.hourly.summary')}
              {hasSales ? '' : ` ${t('m.score.hourly.noSales')}`}
            </Text>
          </Card>
        </>
      ) : null}

      {c.topNightIndustries.length ? (
        <>
          <SectionTitle style={styles.section}>{t('m.score.industries.title')}</SectionTitle>
          <Card style={styles.table}>
            <View style={styles.tr}>
              <Text variant="caption" weight="semibold" color="ink600" style={styles.tdName}>
                {t('m.score.filter.category')}
              </Text>
              <Text variant="caption" weight="semibold" color="ink600" align="right" style={styles.tdAmount}>
                {t('m.score.industries.amount')}
              </Text>
              <Text variant="caption" weight="semibold" color="ink600" align="right" style={styles.tdShare}>
                {t('m.score.industries.share')}
              </Text>
            </View>
            {c.topNightIndustries.map((i) => (
              <View key={i.name}>
                <Divider />
                <View style={styles.tr} accessible accessibilityLabel={`${i.name}, ${t('m.score.industries.amount')} ${t('m.common.won', { n: num(i.nightAmount) })}, ${t('m.score.industries.share')} ${pct(i.nightShare)}`}>
                  <Text variant="label" weight="medium" style={styles.tdName}>
                    {i.name}
                  </Text>
                  <Text variant="label" tabular align="right" style={styles.tdAmount}>
                    {t('m.common.won', { n: num(i.nightAmount) })}
                  </Text>
                  <Text variant="label" tabular align="right" style={styles.tdShare}>
                    {pct(i.nightShare)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle style={styles.section}>{t('event.location')}</SectionTitle>
      <MapBox
        ariaLabel={t('m.score.detail.mapAria', { name: area.name })}
        height={220}
        circles={[{ id: area.trdarCd, lat: area.lat, lng: area.lng, radiusM: area.radiusM, color: SCORE_HEX[band] }]}
        singleDelta={0.008}
      />
      <Text variant="caption" color="ink500" style={styles.mapNote}>
        {t('m.score.detail.mapNote')}
      </Text>

      {/* 모집 중인 자리는 셀러의 자리 찾기 탭에 있다. 시민(거점 화면에서 온다)과 호스트에게는 두지 않는다 */}
      {seller ? (
        <Button
          variant="secondary"
          title={t('m.score.detail.slots', { gu: area.gu })}
          onPress={() => router.dismissTo({ pathname: '/(seller)/slots', params: { gu: area.gu } })}
          style={styles.section}
        />
      ) : null}
      <DataStampLine stamp={meta.data?.dataStamp} show={['quarterly', 'realtime']} style={styles.stamp} />
    </Screen>
  );
}

function FormulaRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.formulaRow} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="label" weight={strong ? 'semibold' : 'regular'} color={strong ? 'ink900' : 'ink700'} style={styles.formulaLabel}>
        {label}
      </Text>
      <Text variant={strong ? 'lead' : 'body'} weight={strong ? 'heavy' : 'bold'} tabular>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { marginBottom: 16 },
  stale: { opacity: 0.5 },
  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scoreText: { flex: 1 },
  scoreLine: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  scoreNumber: { fontSize: 52, lineHeight: 58, letterSpacing: -1 },
  bandLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bandDot: { width: 12, height: 12, borderRadius: 6 },
  say: { marginTop: 6 },
  gap12: { marginTop: 12 },
  section: { marginTop: 28 },
  meters: { paddingVertical: 8 },
  formulaRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  formulaLabel: { flex: 1 },
  chartNote: { marginTop: 10 },
  table: { paddingVertical: 8 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  tdName: { flex: 1 },
  tdAmount: { width: 116 },
  tdShare: { width: 56 },
  mapNote: { marginTop: 6 },
  stamp: { marginTop: 16 },
});
