// 관리 화면에서 함께 쓰는 작은 부품: 구역 제목, 상태 배지, 숫자 칸, 체크 줄, 고르는 칸, 접는 줄, 별점, 불러오는 중·오류 표시, 아래에 붙는 제출 버튼.
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SLOT_FLOW, SLOT_STATUS_LABEL, type SlotStatusKey } from '@shared/domain/slot-status';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Icon, Notice, Screen, Text, YachiNote, Day, NIGHT, useNight } from '@/components';
import { colors, dangerTint, radius, tint } from '@/theme';
import { errorText } from './format';

// ── 구역 제목 ──

/** 구역 제목. inForm은 입력 칸 사이(간격 20)에 놓을 때의 여백이고, note는 꼭 필요한 조건 한 구절이다. */
export function SectionTitle({
  title,
  count,
  accessory,
  note,
  first = false,
  inForm = false,
}: {
  title: string;
  count?: string | number;
  accessory?: ReactNode;
  note?: string;
  first?: boolean;
  inForm?: boolean;
}) {
  return (
    <View style={[styles.sectionTitle, first && styles.sectionTitleFirst, inForm && styles.sectionTitleForm]}>
      <View style={styles.sectionTitleRow}>
        <Text variant="section" accessibilityRole="header" style={styles.shrink}>
          {title}
        </Text>
        {count != null ? (
          <Text variant="body" weight="semibold" color="ink600" tabular>
            {count}
          </Text>
        ) : null}
        {accessory}
      </View>
      {note ? (
        <Text variant="label" color="ink600" style={styles.sectionNote}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

// ── 슬롯 상태 ──

const STATUS_BG: Record<SlotStatusKey, string> = {
  RECRUITING: colors.lamp400,
  REVIEWING: colors.night900,
  CONFIRMED: colors.mint400,
  COMPLETED: tint(0.1),
  SETTLED: 'transparent',
  CANCELLED: 'transparent',
};
const STATUS_FG = { RECRUITING: 'ink900', REVIEWING: 'surface', CONFIRMED: 'ink900', COMPLETED: 'ink700', SETTLED: 'ink600', CANCELLED: 'danger' } as const;
const STATUS_BORDER: Record<SlotStatusKey, string> = {
  RECRUITING: 'transparent',
  REVIEWING: 'transparent',
  CONFIRMED: 'transparent',
  COMPLETED: 'transparent',
  SETTLED: tint(0.25),
  CANCELLED: dangerTint(0.4),
};

export function StatusBadge({ status }: { status: SlotStatusKey }) {
  const night = useNight();
  const light = status === 'RECRUITING' || status === 'CONFIRMED';
  const text = (
    <Text variant="caption" weight="bold" color={STATUS_FG[status]} style={styles.badgeText}>
      {SLOT_STATUS_LABEL[status]}
    </Text>
  );
  return (
    <View style={[styles.badge, { backgroundColor: night && status === 'REVIEWING' ? '#3D44A3' : night && status === 'COMPLETED' ? NIGHT.fill : STATUS_BG[status], borderColor: night && status === 'SETTLED' ? NIGHT.line : STATUS_BORDER[status] }]}>
      {light ? <Day>{text}</Day> : text}
    </View>
  );
}

/** 진행 단계: 모집중 → 심사중 → 확정 → 운영완료 → 정산완료. 지금 단계만 노랗다. */
export function StatusStepper({ status }: { status: SlotStatusKey }) {
  const step = SLOT_FLOW.indexOf(status);
  return (
    <View accessible accessibilityLabel={`진행 단계: ${SLOT_STATUS_LABEL[status]} (${step + 1}/${SLOT_FLOW.length})`} style={styles.stepper}>
      {SLOT_FLOW.map((s, i) => (
        <View key={s} style={[styles.step, i < step ? styles.stepDone : i === step ? styles.stepNow : styles.stepNext]}>
          {i === step ? (
            // 지금 단계는 노란 면이라 밤 화면에서도 남색 글자로 둔다
            <Day>
              <Text variant="caption" weight="bold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {SLOT_STATUS_LABEL[s]}
              </Text>
            </Day>
          ) : (
            <Text variant="caption" weight="semibold" color={i < step ? 'ink800' : 'ink500'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {SLOT_STATUS_LABEL[s]}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

// ── 숫자 칸 ──

/** 옅은 남색 면 위의 이름, 큰 값, 보조 값. 두 칸씩 놓으려면 StatGrid로 감싼다. */
export function StatTile({ label, value, sub, wide = false }: { label: string; value: string; sub?: string; wide?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${label} ${value}${sub ? `, ${sub}` : ''}`} style={[styles.tile, wide ? styles.tileWide : styles.tileHalf]}>
      <Text variant="label" color="ink600">
        {label}
      </Text>
      <Text weight="heavy" tabular style={styles.tileValue} adjustsFontSizeToFit numberOfLines={1} minimumFontScale={0.7}>
        {value}
      </Text>
      {sub ? (
        <Text variant="caption" color="ink600" tabular>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** 이름과 값을 줄마다 적는 옅은 면(누적 성과의 짧은 형태, 수익 배분 내역) */
export function Rows({ rows, footer }: { rows: { label: string; value: string; strong?: boolean }[]; footer?: string }) {
  return (
    <View style={styles.well}>
      {rows.map((r) => (
        <View key={r.label} accessible accessibilityLabel={`${r.label} ${r.value}`} style={styles.row}>
          <Text variant="label" color={r.strong ? 'ink900' : 'ink600'} weight={r.strong ? 'bold' : 'regular'} style={styles.rowLabel}>
            {r.label}
          </Text>
          <Text variant="label" weight={r.strong ? 'bold' : 'semibold'} tabular align="right" style={styles.rowValue}>
            {r.value}
          </Text>
        </View>
      ))}
      {footer ? (
        <Text variant="caption" color="ink600" style={styles.wellFooter}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function Well({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.well, style]}>{children}</View>;
}

// ── 고르기 ──

/** 체크 줄: 네모 칸과 문장. 줄 전체를 누를 수 있다. */
export function Check({ label, checked, onChange, error, disabled = false }: { label: string; checked: boolean; onChange: (next: boolean) => void; error?: string | null; disabled?: boolean }) {
  return (
    <View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled }}
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={({ pressed }) => [styles.check, pressed && styles.pressed, disabled && styles.disabled]}
      >
        <View style={[styles.box, checked && styles.boxOn, !!error && styles.boxInvalid]}>{checked ? <Icon name="check" size={16} strokeWidth={3} color="surface" /> : null}</View>
        <Text variant="body" color="ink900" style={styles.shrink}>
          {label}
        </Text>
      </Pressable>
      {error ? (
        <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite" style={styles.below}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** 격자에 놓는 고르는 칸. 고르면 밤하늘 남색 면에 흰 글자와 체크 표시가 된다. tag는 고를 수 없는 이유 등 짧은 꼬리표다. */
export function ChoiceTile({
  label,
  selected,
  onPress,
  disabled = false,
  tag,
  role = 'checkbox',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  tag?: string;
  role?: 'checkbox' | 'radio';
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={tag ? `${label}, ${tag}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected && styles.choiceOn, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {selected ? <Icon name="check" size={16} strokeWidth={3} color="surface" /> : null}
      <Text variant="body" weight="semibold" color={selected ? 'surface' : 'ink800'} numberOfLines={1} style={styles.shrink}>
        {label}
      </Text>
      {tag ? (
        <View style={styles.tag}>
          <Text variant="caption" weight="bold" color="ink800" style={styles.tagText}>
            {tag}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function ChoiceGrid({ children }: { children: ReactNode }) {
  return <View style={styles.choiceGrid}>{children}</View>;
}

/** 입력 칸 묶음의 이름(TextField의 label과 같은 모양). error를 주면 묶음 아래에 오류를 적는다. */
export function FieldGroup({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <View accessibilityRole="none">
      <Text variant="label" weight="semibold" color="ink700" style={styles.groupLabel}>
        {label}
      </Text>
      {children}
      {error ? (
        <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite" style={styles.below}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="label" color="ink600" style={styles.below}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

// ── 접는 줄 ──

/** 눌러서 펴는 줄("더 보기", "거절하기", "규칙 원문 보기"). open을 주면 바깥에서 여닫는다(폼을 한 번에 하나만 펼 때). */
export function Disclosure({
  title,
  tone = 'default',
  open,
  onToggle,
  children,
}: {
  title: string;
  tone?: 'default' | 'accent' | 'danger';
  open?: boolean;
  onToggle?: (next: boolean) => void;
  children: ReactNode;
}) {
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  const color = tone === 'danger' ? 'danger' : tone === 'accent' ? 'accent' : 'ink700';
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => (onToggle ? onToggle(!isOpen) : setInner(!isOpen))}
        style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
      >
        <Text variant="body" weight="semibold" color={color} style={styles.shrink}>
          {title}
        </Text>
        <View style={isOpen ? styles.chevronOpen : styles.chevronClosed}>
          <Icon name="chevron" size={18} strokeWidth={2.2} color={color} />
        </View>
      </Pressable>
      {isOpen ? <View style={styles.disclosureBody}>{children}</View> : null}
    </View>
  );
}

// ── 별점 ──

/** 별 다섯 개와 점수. 별은 글자라서 호박색으로 적는다(노랑은 흰 바탕에서 글자색으로 쓰지 않는다). */
export function Stars({ value, count }: { value: number; count?: number }) {
  const full = Math.round(value);
  return (
    <View accessible accessibilityLabel={`별점 ${value}점${count != null ? `, 리뷰 ${count}개` : ''}`} style={styles.stars}>
      <Text variant="body" color="accent" style={styles.starText}>
        {'★'.repeat(full)}
        {'☆'.repeat(Math.max(0, 5 - full))}
      </Text>
      <Text variant="label" weight="semibold" color="ink700" tabular>
        {value}
        {count != null ? ` (${count})` : ''}
      </Text>
    </View>
  );
}

export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="별점" style={styles.starPicker}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: v === value }} accessibilityLabel={`${v}점`} onPress={() => onChange(v)} style={styles.starButton}>
          <Text color="accent" style={styles.starBig}>
            {v <= value ? '★' : '☆'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── 불러오는 중, 오류 ──

export function LoadingBlock() {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="불러오는 중" style={styles.loading}>
      <ActivityIndicator color={colors.night700} />
    </View>
  );
}

export function ErrorBlock({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  // 403(다른 사람의 자리, 승인 대기)과 404는 다시 불러도 같아서 다시 시도 버튼을 두지 않는다
  const canRetry = !!onRetry && !(isApiError(error) && (error.status === 403 || error.status === 404));
  return (
    <Card>
      <View accessibilityRole="alert">
        <YachiNote expression="surprised" title={isApiError(error) && error.status === 404 ? '찾을 수 없어요' : '불러오지 못했어요'} body={errorText(error)}>
          {canRetry ? <Button small variant="secondary" block={false} title="다시 시도" onPress={onRetry} style={styles.retry} /> : null}
        </YachiNote>
      </View>
    </Card>
  );
}

/** 처리 결과 한 줄(저장했어요, 오류). 오류는 화면 낭독기에 바로 읽힌다. */
export function ResultLine({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View accessibilityRole={ok ? undefined : 'alert'} accessibilityLiveRegion="polite" style={[styles.result, ok ? styles.resultOk : styles.resultBad]}>
      <Text variant="label" weight="semibold" color={ok ? 'mint600' : 'danger'}>
        {text}
      </Text>
    </View>
  );
}

// ── 작업 화면의 아래에 붙는 제출 버튼 ──

/**
 * Screen의 footer에 넣는다. 오류가 있으면 버튼 위에 흰 면으로 띄운다(어디까지 스크롤했든 보인다).
 * 오류가 떠 있는 동안 본문 끝이 가려지지 않게 화면은 본문 끝에 FooterErrorSpace를 둔다.
 */
export function FormFooter({ title, onPress, loading, disabled, error }: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean; error?: string | null }) {
  return (
    <View>
      {error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.footerError}>
          <Text variant="label" weight="semibold" color="danger">
            {error}
          </Text>
        </View>
      ) : null}
      <Button title={title} onPress={onPress} loading={loading} disabled={disabled} />
    </View>
  );
}

export function FooterErrorSpace({ show }: { show: boolean }) {
  return show ? <View style={styles.footerErrorSpace} /> : null;
}

// ── 승인 대기 ──

/** 승인 전의 호스트에게 보이는 안내. 호스트의 홈과 내 거점 탭 위에 둔다. label은 '거점' 또는 '공간'이다. */
export function PendingNotice({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Notice style={style}>
      <Text variant="body" weight="bold">
        계정 승인을 기다리는 중이에요.
      </Text>
      <Text variant="body" color="ink800" style={styles.pendingBody}>
        소속이 확인되면 {label}을 등록할 수 있어요. 승인되면 알림으로 알려 드려요.
      </Text>
    </Notice>
  );
}

// ── 로그인 확인 ──

/**
 * 관리 화면의 문지기: 로그인 상태를 되살리는 동안 기다리고, 로그인하지 않았으면 로그인으로 안내한다.
 * 로그인하지 않은 사람이 관리 화면을 열면 뿌리 _layout.tsx가 먼저 /login으로 보낸다. 이 안내는 그 사이에 잠깐 보일 수 있는 자리다.
 * 권한은 서버가 확인하고(403), 그 문장을 화면이 그대로 보인다.
 */
export function ManageGate({ title, children }: { title: string; children: ReactNode }) {
  const { user, status } = useAuth();
  const router = useRouter();
  if (status === 'loading') {
    return (
      <Screen title={title} backLabel="">
        <LoadingBlock />
      </Screen>
    );
  }
  if (!user) {
    return (
      <Screen title={title} backLabel="">
        <Card>
          <YachiNote expression="guide" title="로그인이 필요해요" body="호스트 계정으로 로그인해 주세요.">
            <Button small block={false} title="로그인" onPress={() => router.push('/login')} style={styles.retry} />
          </YachiNote>
        </Card>
      </Screen>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  below: { marginTop: 6 },

  sectionTitle: { marginTop: 32, marginBottom: 12 },
  sectionTitleFirst: { marginTop: 0 },
  sectionTitleForm: { marginTop: 12, marginBottom: -4 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sectionNote: { marginTop: 2 },

  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { lineHeight: 16 },

  stepper: { flexDirection: 'row', gap: 4 },
  step: { flex: 1, minHeight: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 2 },
  stepDone: { backgroundColor: tint(0.14), borderColor: 'transparent' },
  stepNow: { backgroundColor: colors.lamp400, borderColor: 'transparent' },
  stepNext: { backgroundColor: 'transparent', borderColor: tint(0.16) },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { backgroundColor: tint(0.06), borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  tileHalf: { flexGrow: 1, flexBasis: '45%' },
  tileWide: { flexBasis: '100%' },
  tileValue: { fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },

  well: { backgroundColor: tint(0.06), borderRadius: radius.input, paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  wellFooter: { marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rowLabel: { flexShrink: 0, maxWidth: '45%' },
  rowValue: { flex: 1 },

  check: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  box: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderWidth: 1.5, borderColor: colors.ink500, backgroundColor: colors.surface },
  boxOn: { backgroundColor: colors.night900, borderColor: colors.night900 },
  boxInvalid: { borderColor: colors.danger },

  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.input,
    backgroundColor: tint(0.06),
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  choiceOn: { backgroundColor: colors.night900 },
  tag: { borderRadius: radius.sm, backgroundColor: tint(0.16), paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontSize: 11, lineHeight: 14 },
  groupLabel: { marginBottom: 8 },

  pendingBody: { marginTop: 4 },

  disclosure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 },
  disclosureBody: { paddingTop: 4, paddingBottom: 8, gap: 12 },
  chevronClosed: { transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },

  stars: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  starText: { letterSpacing: 1 },
  starPicker: { flexDirection: 'row', gap: 2 },
  starButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  starBig: { fontSize: 32, lineHeight: 38 },

  loading: { paddingVertical: 48, alignItems: 'center' },
  retry: { marginTop: 8, alignSelf: 'center' },

  result: { borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  resultOk: { backgroundColor: 'rgba(23, 104, 63, 0.1)' },
  resultBad: { backgroundColor: dangerTint(0.07) },

  footerError: {
    marginBottom: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: dangerTint(0.3),
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    boxShadow: '0 6px 20px -8px rgba(30, 33, 87, 0.3)',
  },
  footerErrorSpace: { height: 72 },
});
