// 셀러 화면이 함께 쓰는 작은 부품과 표기 함수.
// 기본 컴포넌트(@/components)에 없는 것만 여기에 둔다: 구역 제목, 상태 칩, 별점, 숫자 칸, 체크 줄, 접는 목록, 오류 안내.
import { PLATFORM_FEE_PCT, type FeeTypeKey } from '@shared/domain/fees';
import { SLOT_STATUS_LABEL, type SlotStatusKey } from '@shared/domain/slot-status';
import { formatKstRange } from '@shared/time';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { isApiError } from '@/api/client';
import { Button, Card, Chip, Divider, Icon, Text, YachiNote } from '@/components';
import { colors, radius, tint, type ColorName } from '@/theme';

// ── 표기 ──

/** 12,000원. 금액은 서버가 준 정수를 그대로 적는다 */
export function won(n: number): string {
  return `${String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}

export function count(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "12.3(목) 19:00–22:00" */
export function whenLine(slot: { startAt: string; endAt: string }): string {
  return formatKstRange(new Date(slot.startAt), new Date(slot.endAt));
}

/** 서버가 준 문장이 있으면 그대로, 없으면 사정에 맞는 안내 */
export function errorText(e: unknown, fallback = '잠시 뒤에 다시 시도해 주세요.'): string {
  if (isApiError(e)) {
    if (e.isOffline) return '서버에 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요.';
    if (e.hasServerMessage) return e.message;
    return `${fallback}${e.status ? ` (HTTP ${e.status})` : ''}`;
  }
  return fallback;
}

export function fieldErrorsOf(e: unknown): Record<string, string> {
  return isApiError(e) && e.fieldErrors ? e.fieldErrors : {};
}

// ── 구역 제목 ──

export function SectionTitle({ title, aside, accessory, style }: { title: string; aside?: string; accessory?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionTitle, style]}>
      <Text variant="section" accessibilityRole="header">
        {title}
      </Text>
      {aside ? (
        <Text variant="label" weight="semibold" color="ink600">
          {aside}
        </Text>
      ) : null}
      {accessory}
    </View>
  );
}

// ── 칩 ──

/** 비용의 짧은 표기: "무료" / "지원금 70,000원" / "이용료 30,000원" / "수익 배분 10%". 비율은 서버가 준 값으로 적는다 */
export interface FeeInfo {
  feeType: FeeTypeKey;
  amount: number;
  sharePct: number | null;
  platformFeePct: number | null;
}

export function feeText(s: FeeInfo): string {
  if (s.feeType === 'FREE') return '무료';
  if (s.feeType === 'REVENUE_SHARE') return `수익 배분 ${(s.sharePct ?? 0) + (s.platformFeePct ?? PLATFORM_FEE_PCT)}%`;
  return `${s.feeType === 'FEE' ? '이용료' : '지원금'} ${won(s.amount)}`;
}

/** 수익 배분의 풀어 쓴 설명: "매출의 10% (거점 7% + 플랫폼 3%)" */
export function shareText(s: FeeInfo): string {
  const place = s.sharePct ?? 0;
  const platform = s.platformFeePct ?? PLATFORM_FEE_PCT;
  return `매출의 ${place + platform}% (거점 ${place}% + 플랫폼 ${platform}%)`;
}

/** 비용 칩: 지원금은 초록, 무료는 옅은 남색 면, 이용료·수익 배분은 테두리만 */
export function FeeChip({ slot }: { slot: FeeInfo }) {
  const label = feeText(slot);
  if (slot.feeType === 'SUBSIDY') return <Chip label={label} tone="success" />;
  if (slot.feeType === 'FREE') return <Chip label={label} />;
  return <Chip label={label} style={styles.outlineChip} />;
}

export function SlotStatusChip({ status }: { status: SlotStatusKey }) {
  const tone = status === 'REVIEWING' ? 'night' : status === 'CONFIRMED' ? 'success' : status === 'CANCELLED' ? 'danger' : 'default';
  return <Chip label={SLOT_STATUS_LABEL[status]} tone={tone} />;
}

// ── 아이콘 ──

/** 수도(물방울). 기본 아이콘 모음에 없어서 여기서 그린다 */
export function DropIcon({ size = 14, color = 'ink500' }: { size?: number; color?: ColorName }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z" stroke={colors[color]} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const STAR = 'm10 1.8 2.5 5.3 5.7.7-4.2 4 1.1 5.7L10 14.7l-5.1 2.8L6 11.8 1.8 7.8l5.7-.7z';

function Star({ on, size }: { on: boolean; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={STAR} fill={on ? colors.lamp500 : colors.ink200} />
    </Svg>
  );
}

/** 별점 표시(읽기 전용). 숫자를 함께 적어 색만으로 뜻을 전하지 않는다 */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const rounded = Math.round(value);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`별점 ${value}점`} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Star key={v} on={v <= rounded} size={size} />
      ))}
    </View>
  );
}

/** 별점 고르기(1~5). 별 하나의 터치 영역은 44다 */
export function StarInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.starInput}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityLabel={`${v}점`}
          accessibilityState={{ checked: value === v }}
          onPress={() => onChange(v)}
          style={styles.starButton}
        >
          <Star on={v <= value} size={34} />
        </Pressable>
      ))}
    </View>
  );
}

// ── 숫자 칸 ──

/** 옅은 남색 면 위의 큰 숫자. 두 칸씩 나란히 놓는다(카드 안에 넣지 않는다) */
export function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View accessible accessibilityLabel={`${label} ${value}${sub ? `, ${sub}` : ''}`} style={styles.tile}>
      <Text variant="label" color="ink600">
        {label}
      </Text>
      <Text weight="heavy" tabular style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      {sub ? (
        <Text variant="caption" color="ink600">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.tileGrid}>{children}</View>;
}

// ── 체크 줄 ──

/** 네모 체크 칸과 글. 줄 전체가 눌린다(높이 44 이상) */
export function CheckRow({
  checked,
  onChange,
  label,
  desc,
  disabled,
  error,
  boxed,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  desc?: string;
  disabled?: boolean;
  error?: boolean;
  /** 옅은 남색 면으로 감싼다(여러 개를 나란히 고를 때) */
  boxed?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={desc ? `${label}, ${desc}` : label}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={({ pressed }) => [styles.checkRow, boxed && styles.checkBoxed, boxed && checked && styles.checkBoxedOn, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <View style={[styles.box, checked && styles.boxOn, error && !checked && styles.boxError]}>{checked ? <Icon name="check" size={16} strokeWidth={2.8} color="surface" /> : null}</View>
      <View style={styles.checkText}>
        <Text variant="body" weight={boxed ? 'semibold' : 'medium'}>
          {label}
        </Text>
        {desc ? (
          <Text variant="label" color="ink600">
            {desc}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// ── 접는 목록 ──

/**
 * 카드 하나에 줄 목록으로 담고, 먼저 몇 줄만 보여 준 뒤 나머지는 "더 보기"로 접는다(DESIGN.md "글의 양").
 * initial이 0이면 처음에는 "… 보기" 줄만 보인다(지난 일).
 */
export function FoldList<T>({
  items,
  initial = 3,
  keyOf,
  render,
  moreLabel,
  style,
}: {
  items: readonly T[];
  initial?: number;
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
  moreLabel?: (hidden: number) => string;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const shown = open ? items : items.slice(0, initial);
  const hidden = items.length - Math.min(initial, items.length);
  return (
    <Card flush style={style}>
      {shown.map((item, i) => (
        <View key={keyOf(item)}>
          {i > 0 ? <Divider inset={20} /> : null}
          <View style={styles.foldRow}>{render(item)}</View>
        </View>
      ))}
      {hidden > 0 ? (
        <>
          {shown.length > 0 ? <Divider /> : null}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)} style={({ pressed }) => [styles.foldMore, pressed && styles.pressed]}>
            <Text weight="semibold" color="ink700">
              {open ? '접기' : (moreLabel?.(hidden) ?? `${hidden}건 더 보기`)}
            </Text>
            <View style={open ? styles.chevronUp : styles.chevronDown}>
              <Icon name="chevron" size={16} color="ink600" />
            </View>
          </Pressable>
        </>
      ) : null}
    </Card>
  );
}

/** 목록이 비었을 때 카드 자리에 놓는 한 줄 */
export function EmptyNote({ children }: { children: string }) {
  return (
    <View style={styles.empty}>
      <Text color="ink600">{children}</Text>
    </View>
  );
}

// ── 불러오지 못했을 때 ──

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <YachiNote expression="surprised" title="불러오지 못했어요" body={errorText(error)} label="놀란 야치">
      <Button small variant="secondary" block={false} title="다시 시도" onPress={onRetry} style={styles.retry} />
    </YachiNote>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  outlineChip: { backgroundColor: 'transparent', borderWidth: 1, borderColor: tint(0.28), paddingVertical: 3 },
  stars: { flexDirection: 'row', gap: 1 },
  starInput: { flexDirection: 'row', marginLeft: -5 },
  starButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: tint(0.06), borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  tileValue: { fontSize: 22, lineHeight: 29, letterSpacing: -0.4 },
  checkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  checkBoxed: { backgroundColor: tint(0.06), borderRadius: radius.input, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1.5, borderColor: 'transparent' },
  checkBoxedOn: { backgroundColor: colors.surface, borderColor: colors.night700 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.ink300, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  boxOn: { backgroundColor: colors.night900, borderColor: colors.night900 },
  boxError: { borderColor: colors.danger },
  checkText: { flex: 1, gap: 1 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  retry: { alignSelf: 'center', marginTop: 8 },
  foldRow: { paddingHorizontal: 20, paddingVertical: 14 },
  foldMore: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 20 },
  chevronDown: { transform: [{ rotate: '90deg' }] },
  chevronUp: { transform: [{ rotate: '-90deg' }] },
  empty: { backgroundColor: tint(0.05), borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 14 },
});
