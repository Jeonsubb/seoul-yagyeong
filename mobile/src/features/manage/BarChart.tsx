// 날짜별 막대 차트. View로만 그린다. 값은 막대 위에 글자로도 적고, 막대마다 화면 낭독기용 이름이 있다.
// 두 계열(콘텐츠 운영일, 비운영일)은 색과 범례로 나누고, 운영일 막대 아래에는 "운영" 글자를 함께 적는다(색만으로 구분하지 않는다).
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components';
import { layout, tint } from '@/theme';
import { compactNum, num } from './format';

/** DESIGN.md의 차트 2계열 색. 색각 이상 구분 검사를 통과한 짝이다(제1·제3 색각 ΔE 22 이상) */
const COLOR_A = '#B8841C';
const COLOR_B = '#5B62C8';
const BAR_H = 120;
const COL_W = 46;

export interface BarDatum {
  /** 막대 아래에 적는 이름. 예: "12/1(화)" */
  label: string;
  value: number | null;
  /** true면 첫 계열(콘텐츠 운영일) */
  primary: boolean;
}

export function BarChart({ title, data, unit, legend }: { title: string; data: BarDatum[]; unit: string; legend: [string, string] }) {
  const max = Math.max(1, ...data.map((d) => d.value ?? 0));
  return (
    <View>
      <Text variant="body" weight="bold" accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.legend}>
        <LegendItem color={COLOR_A} label={legend[0]} />
        <LegendItem color={COLOR_B} label={legend[1]} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.cols}>
        {data.map((d) => (
          <View key={d.label} accessible accessibilityLabel={`${d.label} ${d.primary ? legend[0] : legend[1]} ${d.value == null ? '값 없음' : `${num(d.value)}${unit}`}`} style={styles.col}>
            <Text variant="caption" weight="semibold" color="ink800" tabular numberOfLines={1} style={styles.value}>
              {d.value == null ? '–' : compactNum(d.value)}
            </Text>
            <View style={styles.track}>
              <View style={[styles.bar, { height: d.value == null ? 0 : Math.max(3, (d.value / max) * BAR_H), backgroundColor: d.primary ? COLOR_A : COLOR_B }]} />
            </View>
            <Text variant="caption" color="ink600" tabular numberOfLines={1} style={styles.colLabel}>
              {d.label}
            </Text>
            <Text variant="caption" weight="bold" color="ink800" style={styles.mark}>
              {d.primary ? '운영' : ' '}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text variant="caption" color="ink700">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 14, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  // 화면의 좌우 여백까지 막대가 흘러가게 한다
  scroll: { marginHorizontal: -layout.gutter, marginTop: 10 },
  cols: { paddingHorizontal: layout.gutter, gap: 4 },
  col: { width: COL_W, alignItems: 'center' },
  value: { fontSize: 11, lineHeight: 15 },
  track: { height: BAR_H, width: 22, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: tint(0.25) },
  bar: { width: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  colLabel: { marginTop: 4, fontSize: 10, lineHeight: 14 },
  mark: { fontSize: 10, lineHeight: 13 },
});
