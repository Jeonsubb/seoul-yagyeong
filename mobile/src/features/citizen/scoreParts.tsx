// 야간 입지 점수 화면의 부품: 점수 구간의 색, 불빛 밝기가 달라지는 야치, 범례, 점수 링, 시간대별 막대 차트.
// 점수 단계는 호박색 한 계열이고 진할수록 높은 점수다(DESIGN.md). 색만으로 알리지 않게 점수와 구간 이름을 항상 글자로 함께 적는다.
import { paminiForScore } from '@pamini/svg';
import type { ScoreBand, ScoreCategory } from '@shared/domain/score';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text, Yachi } from '@/components';
import { useT, type AppMessageKey } from '@/i18n';
import { tint } from '@/theme';
import { MovingYachi } from './ui';

/** 웹의 globals.css --score-* 와 같은 값 */
export const SCORE_HEX: Record<ScoreBand, string> = { low: '#DFA826', mid: '#B98310', high: '#8A5B08', top: '#553400' };
export const SCORE_BANDS: ScoreBand[] = ['low', 'mid', 'high', 'top'];
const BAND_RANGE: Record<ScoreBand, string> = { low: '0~39', mid: '40~59', high: '60~79', top: '80~100' };
export const SCORE_CATEGORY_KEYS: ScoreCategory[] = ['ALL', 'FOOD', 'SERVICE', 'RETAIL'];

export const bandKey = (band: ScoreBand): AppMessageKey => `m.score.band.${band}`;
export const categoryKey = (c: ScoreCategory): AppMessageKey => `m.score.cat.${c}`;

/** 점수 구간에 따라 불빛 밝기가 달라지는 야치와 점수·구간 이름 */
export function ScoreLamp({ score, band, size = 40 }: { score: number; band: ScoreBand; size?: number }) {
  const t = useT();
  const { glow, expression } = paminiForScore(score);
  return (
    <View style={styles.lamp}>
      <Yachi expression={expression} glow={glow} size={size} />
      <View>
        <Text variant="lead" weight="heavy" tabular style={styles.lampScore}>
          {t('m.score.points', { n: score.toFixed(0) })}
        </Text>
        <Text variant="caption" weight="semibold" color="ink600" style={styles.lampBand}>
          {t(bandKey(band))}
        </Text>
      </View>
    </View>
  );
}

export function ScoreLegend() {
  const t = useT();
  return (
    <View accessible accessibilityLabel={`${t('m.score.legendAria')}: ${SCORE_BANDS.map((b) => `${BAND_RANGE[b]} ${t(bandKey(b))}`).join(', ')}`} style={styles.legend}>
      {SCORE_BANDS.map((b) => (
        <View key={b} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: SCORE_HEX[b] }]} />
          <Text variant="caption" color="ink700" tabular>
            {BAND_RANGE[b]} {t(bandKey(b))}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 점수만큼 채워지는 링 안의 야치. 링은 장식이고 같은 값이 옆에 숫자로 적혀 있다. */
export function ScoreRing({ score, band, size = 116 }: { score: number; band: ScoreBand; size?: number }) {
  const t = useT();
  const { glow, expression } = paminiForScore(score);
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={tint(0.1)} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={SCORE_HEX[band]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <MovingYachi expression={expression} glow={glow} size={Math.round(size * 0.66)} motion={band === 'top' ? 'bounce' : 'none'} label={t('m.score.yachiAria', { glow })} />
      </View>
    </View>
  );
}

// ── 시간대별 막대 차트 ──
// 축은 하나(%), 계열은 둘(유동인구, 매출). 색은 DESIGN.md의 차트 2계열 색이다. 막대 위에 값을 적고 범례를 항상 보인다.

const CHART_POP = '#5B62C8';
const CHART_SALES = '#B8841C';
const CHART_HEIGHT = 120;

export function HourlyChart({ bands, pop, sales, popLabel, salesLabel }: { bands: string[]; pop: (number | null)[]; sales: (number | null)[] | null; popLabel: string; salesLabel: string }) {
  const max = Math.max(1, ...pop.map((v) => v ?? 0), ...(sales ?? []).map((v) => v ?? 0));
  const bandLabel = (b: string) => {
    const m = /^(\d{2})-(\d{2})$/.exec(b);
    return m ? `${Number(m[1])}–${Number(m[2])}` : b;
  };
  const bar = (v: number | null, color: string) => (
    <View style={styles.barSlot}>
      {v != null ? (
        <>
          <Text variant="caption" color="ink700" tabular style={styles.barValue}>
            {Math.round(v)}
          </Text>
          <View style={[styles.bar, { height: Math.max(2, (v / max) * CHART_HEIGHT), backgroundColor: color }]} />
        </>
      ) : null}
    </View>
  );
  return (
    <View>
      <View style={styles.chartLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSquare, { backgroundColor: CHART_POP }]} />
          <Text variant="caption" color="ink700">
            {popLabel}
          </Text>
        </View>
        {sales ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendSquare, { backgroundColor: CHART_SALES }]} />
            <Text variant="caption" color="ink700">
              {salesLabel}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.chart}>
        {bands.map((b, i) => (
          <View
            key={b}
            accessible
            accessibilityLabel={`${bandLabel(b)}: ${popLabel} ${pop[i] ?? '-'}%${sales ? `, ${salesLabel} ${sales[i] ?? '-'}%` : ''}`}
            style={styles.group}
          >
            <View style={styles.bars}>
              {bar(pop[i] ?? null, CHART_POP)}
              {sales ? bar(sales[i] ?? null, CHART_SALES) : null}
            </View>
            <Text variant="caption" color="ink600" tabular style={styles.groupLabel}>
              {bandLabel(b)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lamp: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lampScore: { lineHeight: 22 },
  lampBand: { fontSize: 11, lineHeight: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendSquare: { width: 10, height: 10, borderRadius: 2 },
  ringCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chartLegend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginBottom: 8 },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  group: { flex: 1, alignItems: 'center' },
  bars: { height: CHART_HEIGHT + 18, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, borderBottomWidth: 1, borderBottomColor: tint(0.25) },
  barSlot: { width: 18, alignItems: 'center', justifyContent: 'flex-end' },
  barValue: { fontSize: 10, lineHeight: 14 },
  bar: { width: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  groupLabel: { fontSize: 11, lineHeight: 14, marginTop: 4, marginBottom: 4 },
});
