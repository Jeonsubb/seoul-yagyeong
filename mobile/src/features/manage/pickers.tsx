// 날짜와 시각을 고르는 부품. 기기의 달력·시계 창을 띄우지 않는다(DESIGN.md "날짜와 시각").
// - DayChips: 가로로 넘기는 날짜 칩
// - SelectField: 입력 칸처럼 생긴 줄을 누르면 아래에서 목록이 올라온다(30분 단위 시각, 자치구)
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayOptions } from '@shared/time';
import { Icon, Text, Day } from '@/components';
import { colors, layout, radius, tint } from '@/theme';

const CHIP_W = 54;
const CHIP_GAP = 6;

export interface DayChipsProps {
  label: string;
  /** 첫 날짜(KST YYYY-MM-DD)와 보여 줄 날 수 */
  from: string;
  count: number;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}

export function DayChips({ label, from, count, value, onChange, error }: DayChipsProps) {
  const days = dayOptions(from, count);
  const picked = days.find((d) => d.value === value);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const scrolled = useRef(false);

  // 처음 고른 날짜가 보이는 위치로 넘겨 둔다
  useEffect(() => {
    if (!width || scrolled.current) return;
    scrolled.current = true;
    const i = days.findIndex((d) => d.value === value);
    if (i > 0) ref.current?.scrollTo({ x: Math.max(0, i * (CHIP_W + CHIP_GAP) - width / 2 + CHIP_W / 2), animated: false });
  }, [width, days, value]);

  return (
    <View>
      <View style={styles.dayHead}>
        <Text variant="label" weight="semibold" color="ink700">
          {label}
        </Text>
        {/* 칩에는 요일과 날짜만 있어서, 고른 날의 달을 여기에 함께 적는다 */}
        {picked ? (
          <Text variant="label" weight="semibold" color="ink900" tabular>
            {picked.month}월 {picked.day}일 ({picked.dow})
          </Text>
        ) : null}
      </View>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.dayScroll}
        contentContainerStyle={styles.dayRow}
      >
        {days.map((d, i) => {
          const on = d.value === value;
          const showMonth = i === 0 || d.day === 1;
          return (
            <Pressable
              key={d.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${d.month}월 ${d.day}일 ${d.dow}요일`}
              onPress={() => onChange(d.value)}
              style={({ pressed }) => [styles.day, on && styles.dayOn, pressed && styles.pressed]}
            >
              <Text variant="caption" weight="semibold" color={on ? 'surface' : 'ink600'} style={styles.dayTop}>
                {showMonth ? `${d.month}월` : d.dow}
              </Text>
              <Text weight="bold" tabular color={on ? 'surface' : 'ink900'} style={styles.dayNum}>
                {d.day}
              </Text>
              {showMonth ? (
                <Text variant="caption" color={on ? 'surface' : 'ink600'} style={styles.dayBottom}>
                  {d.dow}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? (
        <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite" style={styles.below}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** 30분 단위 시각 목록. extra는 목록에 없는 값(예: 23:59)을 끼워 넣는다. */
export function timeOptions(extra?: string): string[] {
  const out: string[] = [];
  for (let h = 0; h < 24; h++) for (const m of ['00', '30']) out.push(`${String(h).padStart(2, '0')}:${m}`);
  if (extra && !out.includes(extra)) out.push(extra);
  return out.sort();
}

const ROW_H = 52;

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string | null;
}

export function SelectField({ label, value, options, onChange, placeholder = '골라 주세요', hint, error }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.selectWrap}>
      <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || placeholder}`}
        accessibilityHint="누르면 목록에서 골라요"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.select, !!error && styles.selectInvalid, pressed && styles.pressed]}
      >
        <Text variant="lead" color={value ? 'ink900' : 'ink500'} tabular numberOfLines={1} style={styles.shrink}>
          {value || placeholder}
        </Text>
        <View style={styles.down}>
          <Icon name="chevron" size={18} strokeWidth={2.2} color="ink600" />
        </View>
      </Pressable>
      {error ? (
        <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite" style={styles.below}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="label" color="ink600" style={styles.below}>
          {hint}
        </Text>
      ) : null}
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <Day>
          <SafeAreaProvider>
            <OptionSheet
              title={label}
              value={value}
              options={options}
              onPick={(v) => {
                onChange(v);
                setOpen(false);
              }}
              onClose={() => setOpen(false)}
            />
          </SafeAreaProvider>
        </Day>
      </Modal>
    </View>
  );
}

function OptionSheet({ title, value, options, onPick, onClose }: { title: string; value: string; options: readonly string[]; onPick: (v: string) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const index = Math.max(0, options.indexOf(value));
  return (
    <View style={styles.sheet}>
      <View style={styles.sheetHead}>
        <Text variant="section" accessibilityRole="header" style={styles.shrink}>
          {title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <Icon name="close" size={20} color="ink800" />
        </Pressable>
      </View>
      <FlatList
        data={options as string[]}
        keyExtractor={(o) => o}
        getItemLayout={(_, i) => ({ length: ROW_H, offset: ROW_H * i, index: i })}
        // 고른 값이 가운데쯤 보이게 연다
        initialScrollIndex={Math.max(0, index - 4)}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        renderItem={({ item }) => {
          const on = item === value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={item}
              onPress={() => onPick(item)}
              style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.pressed]}
            >
              <Text variant="lead" weight={on ? 'bold' : 'regular'} tabular>
                {item}
              </Text>
              {on ? <Icon name="check" size={20} strokeWidth={2.6} color="night900" /> : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.75 },
  label: { marginBottom: 8 },
  below: { marginTop: 6 },

  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  // 화면의 좌우 여백까지 칩이 흘러가게 한다
  dayScroll: { marginHorizontal: -layout.gutter },
  dayRow: { gap: CHIP_GAP, paddingHorizontal: layout.gutter },
  day: { width: CHIP_W, minHeight: 68, alignItems: 'center', justifyContent: 'center', borderRadius: radius.input, backgroundColor: tint(0.06), paddingVertical: 6 },
  dayOn: { backgroundColor: colors.night900 },
  dayTop: { fontSize: 11, lineHeight: 14 },
  dayNum: { fontSize: 19, lineHeight: 24 },
  dayBottom: { fontSize: 10, lineHeight: 13 },

  selectWrap: { flexGrow: 1, flexBasis: 0 },
  select: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: tint(0.06),
    paddingHorizontal: 16,
  },
  selectInvalid: { borderColor: colors.danger },
  down: { transform: [{ rotate: '90deg' }] },

  sheet: { flex: 1, backgroundColor: colors.paper },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: layout.gutter, paddingTop: 20, paddingBottom: 12 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: tint(0.1) },
  option: { height: ROW_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.gutter },
  optionOn: { backgroundColor: tint(0.08) },
});
