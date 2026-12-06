// 셀러·호스트 홈이 함께 쓰는 부품: 인사 머리말, 구역 제목, 할 일 카드(줄마다 버튼 하나), 작은 숫자 칸.
// 노란 버튼은 화면에 하나만 둔다: 할 일 줄 가운데 primary로 준 줄 하나만 노랗게 칠한다.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, SampleBadge, Text, type IconName, Day, NIGHT, useNight } from '@/components';
import { colors, radius, shadow, tint } from '@/theme';

/** 화면 맨 위: 작은 인사 한 줄과 큰 제목(옆에 개수) */
export function HomeHeader({ hello, title, count, accessory }: { hello?: string; title: string; count?: number; accessory?: ReactNode }) {
  return (
    <View style={styles.header}>
      {hello ? (
        <Text variant="body" weight="semibold" color="ink600" numberOfLines={1}>
          {hello}
        </Text>
      ) : null}
      <View style={styles.titleRow}>
        <Text variant="title" accessibilityRole="header" style={styles.shrink}>
          {title}
          {count ? (
            <Text variant="section" weight="heavy" color="ink500" tabular>
              {' '}
              {count}
            </Text>
          ) : null}
        </Text>
        {accessory}
      </View>
    </View>
  );
}

/** 구역 제목: 큰 글자 옆에 개수, 오른쪽에 글자 링크나 작은 버튼 */
export function HomeSection({ title, count, action, onAction, right, style }: { title: string; count?: number; action?: string; onAction?: () => void; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <Text variant="section" weight="heavy" accessibilityRole="header" style={styles.shrink}>
        {title}
        {count != null ? (
          <Text variant="lead" weight="bold" color="ink500" tabular>
            {' '}
            {count}
          </Text>
        ) : null}
      </Text>
      {right ??
        (action && onAction ? (
          <Pressable accessibilityRole="button" accessibilityLabel={action} hitSlop={10} onPress={onAction} style={({ pressed }) => pressed && styles.pressed}>
            <Text variant="label" weight="semibold" color="ink600">
              {action} ›
            </Text>
          </Pressable>
        ) : null)}
    </View>
  );
}

const TONE = {
  lamp: { bg: colors.lamp200, fg: 'lamp700' },
  night: { bg: colors.night100, fg: 'night700' },
  mint: { bg: 'rgba(143, 220, 184, 0.32)', fg: 'mint600' },
} as const;

export interface TodoRowProps {
  icon: IconName;
  tone?: keyof typeof TONE;
  title: string;
  sub: string;
  action: string;
  /** 이 화면의 노란 버튼(하나만) */
  primary?: boolean;
  sample?: boolean;
  onPress: () => void;
}

/** 할 일 카드: 줄마다 아이콘, 제목·설명, 오른쪽 작은 버튼. 줄 전체를 눌러도 같은 일을 한다 */
export function TodoCard({ rows }: { rows: TodoRowProps[] }) {
  const night = useNight();
  return (
    <View style={[styles.todo, night && styles.surfaceNight]}>
      {rows.map((r, i) => (
        <Pressable
          key={`${r.title}-${r.sub}`}
          accessibilityRole="button"
          accessibilityLabel={`${r.title}, ${r.sub}${r.sample ? ', 예시 데이터' : ''}, ${r.action}`}
          onPress={r.onPress}
          style={({ pressed }) => [styles.todoRow, i > 0 && styles.todoDivider, pressed && styles.rowPressed]}
        >
          <View style={[styles.todoIcon, { backgroundColor: TONE[r.tone ?? 'night'].bg }]}>
            <Day>
              <Icon name={r.icon} size={20} strokeWidth={2} color={TONE[r.tone ?? 'night'].fg} />
            </Day>
          </View>
          <View style={styles.todoText}>
            <View style={styles.todoTitle}>
              <Text variant="body" weight="bold" style={styles.shrink} numberOfLines={1}>
                {r.title}
              </Text>
              {r.sample ? <SampleBadge label="예시" /> : null}
            </View>
            <Text variant="label" color="ink600" numberOfLines={2}>
              {r.sub}
            </Text>
          </View>
          <View style={[styles.todoButton, night && styles.fillNight, r.primary && styles.todoButtonPrimary]}>
            {r.primary ? (
              <Day>
                <Text variant="label" weight="bold">
                  {r.action}
                </Text>
              </Day>
            ) : (
              <Text variant="label" weight="bold">
                {r.action}
              </Text>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** 작은 숫자 칸(3개를 한 줄에) */
export function MiniStats({ items }: { items: { label: string; value: number | string }[] }) {
  const night = useNight();
  return (
    <View style={styles.stats}>
      {items.map((it) => (
        <View key={it.label} accessible accessibilityLabel={`${it.label} ${it.value}`} style={[styles.stat, night && styles.fillNight]}>
          <Text weight="heavy" tabular style={styles.statValue}>
            {it.value}
          </Text>
          <Text variant="caption" weight="semibold" color="ink600" numberOfLines={1}>
            {it.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 작은 버튼(구역 제목 오른쪽 등). 기본은 노랑이고, 화면에 다른 노란 버튼이 있으면 soft(옅은 남색)로 둔다 */
export function SmallPrimary({ label, icon, soft = false, onPress }: { label: string; icon?: IconName; soft?: boolean; onPress: () => void }) {
  const night = useNight();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.small, soft && (night ? styles.fillNight : styles.smallSoft), pressed && styles.pressed]}>
      {soft ? (
        <>
          {icon ? <Icon name={icon} size={16} strokeWidth={2.4} /> : null}
          <Text variant="label" weight="bold">
            {label}
          </Text>
        </>
      ) : (
        <Day>
          {icon ? <Icon name={icon} size={16} strokeWidth={2.4} /> : null}
          <Text variant="label" weight="bold">
            {label}
          </Text>
        </Day>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  surfaceNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  fillNight: { backgroundColor: NIGHT.fill },
  pressed: { opacity: 0.6 },
  header: { marginBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 30, marginBottom: 12 },
  todo: { borderRadius: radius.xl, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, boxShadow: shadow.card, overflow: 'hidden' },
  todoRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  todoDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.14) },
  rowPressed: { backgroundColor: tint(0.04) },
  todoIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  todoText: { flex: 1, minWidth: 0, gap: 1 },
  todoTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  todoButton: { minWidth: 52, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.night100, paddingHorizontal: 12 },
  todoButtonPrimary: { backgroundColor: colors.lamp400 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 18, backgroundColor: tint(0.05), paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  statValue: { fontSize: 24, lineHeight: 30 },
  smallSoft: { backgroundColor: colors.night100 },
  small: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, backgroundColor: colors.lamp400, paddingHorizontal: 12 },
});
