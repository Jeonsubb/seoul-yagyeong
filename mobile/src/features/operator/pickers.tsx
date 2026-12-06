// 고르는 부품: 날짜 칩(DayChips)과 목록에서 하나 고르기(SelectField).
// 기기의 달력·시계 창을 띄우지 않는다(DESIGN.md "날짜와 시각").
import { dayOptions, kstDateStr } from '@shared/time';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Text, Day } from '@/components';
import { colors, layout, radius, tint } from '@/theme';

// ── 날짜 칩 ──

export interface DayChipsProps {
  /** YYYY-MM-DD(한국 시각). 고르지 않았으면 '' */
  value: string;
  onChange: (value: string) => void;
  /** 화면 낭독기용 이름: "날짜(부터)" */
  label: string;
  /** 며칠 치를 보여 줄지 */
  days?: number;
  /** 이 날보다 이른 날은 고를 수 없다 */
  min?: string;
  /** 맨 앞의 "고르지 않음" 칩에 적을 말 */
  anyLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** 가로로 넘기는 날짜 칩. 오늘부터 days일을 보여 주고, 고른 날을 다시 누르면 풀린다. */
export function DayChips({ value, onChange, label, days = 35, min, anyLabel = '전체', style }: DayChipsProps) {
  const today = kstDateStr(new Date());
  const options = dayOptions(today, days);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      keyboardShouldPersistTaps="handled"
      style={[styles.dayScroll, style]}
      contentContainerStyle={styles.dayRow}
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={`${label} ${anyLabel}`}
        accessibilityState={{ checked: value === '' }}
        onPress={() => onChange('')}
        style={({ pressed }) => [styles.day, styles.dayAny, value === '' ? styles.dayOn : styles.dayOff, pressed && styles.pressed]}
      >
        <Text variant="body" weight="semibold" color={value === '' ? 'surface' : 'ink800'}>
          {anyLabel}
        </Text>
      </Pressable>
      {options.map((d) => {
        const on = d.value === value;
        const off = !!min && d.value < min;
        return (
          <Pressable
            key={d.value}
            accessibilityRole="radio"
            accessibilityLabel={`${d.month}월 ${d.day}일 ${d.dow}요일${d.value === today ? ', 오늘' : ''}`}
            accessibilityState={{ checked: on, disabled: off }}
            disabled={off}
            onPress={() => onChange(on ? '' : d.value)}
            style={({ pressed }) => [styles.day, on ? styles.dayOn : styles.dayOff, off && styles.dayDisabled, pressed && styles.pressed]}
          >
            <Text variant="caption" weight="semibold" color={on ? 'surface' : d.isWeekend ? 'accent' : 'ink600'}>
              {d.value === today ? '오늘' : d.dow}
            </Text>
            <Text variant="body" weight="bold" tabular color={on ? 'surface' : 'ink900'}>
              {d.month}.{d.day}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ── 목록에서 하나 고르기 ──

const OPTION_HEIGHT = 52;

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  /** 시트의 제목. 비우면 label */
  title?: string;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** 입력 칸처럼 보이는 고르기 칸. 누르면 아래에서 시트가 올라와 목록에서 하나를 고른다. */
export function SelectField({ label, value, options, onChange, title, error, style }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const current = options.find((o) => o.value === value);
  // 시트를 열면 고른 항목이 보이는 곳에서 시작한다
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <View style={style}>
      <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${current?.label ?? ''}`}
        accessibilityHint="눌러서 고르기"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.select, !!error && styles.selectInvalid, pressed && styles.pressed]}
      >
        <Text variant="lead" numberOfLines={1} style={styles.selectText}>
          {current?.label ?? ''}
        </Text>
        <View style={styles.chevronDown}>
          <Icon name="chevron" size={18} color="ink600" />
        </View>
      </Pressable>
      {error ? (
        <Text variant="label" weight="semibold" color="danger" style={styles.below} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Day>
          <View style={styles.modalRoot}>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => setOpen(false)} style={styles.backdrop} />
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={styles.grabber} />
              <View style={styles.sheetHeader}>
                <Text variant="section" accessibilityRole="header" style={styles.sheetTitle}>
                  {title ?? label}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="닫기" hitSlop={8} onPress={() => setOpen(false)} style={styles.close}>
                  <Icon name="close" size={20} color="ink700" />
                </Pressable>
              </View>
              <ScrollView accessibilityRole="radiogroup" style={styles.options} contentContainerStyle={styles.optionsInner} contentOffset={{ x: 0, y: Math.max(0, selectedIndex - 2) * OPTION_HEIGHT }}>
                {options.map((o) => {
                  const on = o.value === value;
                  return (
                    <Pressable
                      key={o.value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        onChange(o.value);
                        setOpen(false);
                      }}
                      style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.pressed]}
                    >
                      <Text variant="lead" weight={on ? 'bold' : 'regular'} style={styles.selectText}>
                        {o.label}
                      </Text>
                      {on ? <Icon name="check" size={20} strokeWidth={2.4} color="night700" /> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Day>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  dayScroll: { marginHorizontal: -layout.gutter },
  dayRow: { paddingHorizontal: layout.gutter, gap: 6 },
  day: { minWidth: 52, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, paddingHorizontal: 10, paddingVertical: 6 },
  dayAny: { minWidth: 60 },
  dayOff: { backgroundColor: tint(0.08) },
  dayOn: { backgroundColor: colors.night900 },
  dayDisabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },

  label: { marginBottom: 8 },
  select: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: tint(0.06),
    paddingHorizontal: 16,
  },
  selectInvalid: { borderColor: colors.danger },
  selectText: { flex: 1 },
  chevronDown: { transform: [{ rotate: '90deg' }] },
  below: { marginTop: 6 },

  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(21, 23, 59, 0.32)' },
  sheet: { maxHeight: '72%', backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: tint(0.2) },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 14, paddingBottom: 8 },
  sheetTitle: { flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: tint(0.08) },
  options: { flexGrow: 0 },
  optionsInner: { paddingHorizontal: 12, paddingBottom: 8 },
  option: { height: OPTION_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, paddingHorizontal: 12 },
  optionOn: { backgroundColor: tint(0.07) },
});
