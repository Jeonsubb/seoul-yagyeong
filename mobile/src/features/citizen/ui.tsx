// 시민 화면이 함께 쓰는 작은 부품: 불러오는 중·오류, 구역 제목, 혼잡도 배지와 날씨 한 줄, 데이터 기준, 별점, 미터, 접는 상자, 줄 링크.
import { congestText, weatherText } from '@shared/i18n/labels';
import { formatKstShort, quarterLabel } from '@shared/time';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useAnimatedValue, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { isApiError } from '@/api/client';
import { Button, Icon, SampleBadge, Text, Yachi, YachiNote, type IconName, type YachiProps, Day, NIGHT, useNight } from '@/components';
import { useLocale, useT, type AppTranslate } from '@/i18n';
import { colors, radius, tint } from '@/theme';
import type { DataStampInfo, Live } from './api';

// ── 시각 ──

/** 지금 시각. 1분마다 바뀐다(진행 중 표시, 시간표의 "지금" 표시가 화면에 머무는 동안에도 맞게). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// ── 오류 문구 ──

/** 화면에 보일 오류 문장. 서버가 준 문장이 있으면 그대로, 없으면 상황에 맞는 안내로 바꾼다. */
export function errorText(e: unknown, t: AppTranslate): string {
  if (isApiError(e)) {
    if (e.isOffline) return t('m.error.offline');
    if (e.hasServerMessage) return e.message;
  }
  return t('error.generic');
}

// ── 야치의 움직임 ──

/** 기기의 "동작 줄이기" 설정. 아직 모르면 null(그동안은 움직이지 않는다). */
export function useReduceMotion(): boolean | null {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setReduce(v);
      })
      .catch(() => {
        if (alive) setReduce(true);
      });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

export type YachiMotionKind = 'none' | 'bounce' | 'float';

/** 움직이는 야치: bounce(통통 뛰기), float(천천히 떠오르기). "동작 줄이기"가 켜져 있으면 가만히 있는다(docs/character.md). */
export function MovingYachi({ motion = 'none', style, ...rest }: YachiProps & { motion?: YachiMotionKind }) {
  const reduce = useReduceMotion();
  const v = useAnimatedValue(0);
  const active = motion !== 'none' && reduce === false;

  useEffect(() => {
    if (!active) {
      v.setValue(0);
      return;
    }
    const bounce = motion === 'bounce';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: bounce ? 280 : 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: bounce ? 280 : 1600, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(bounce ? 1400 : 0),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, motion, v]);

  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, motion === 'bounce' ? -8 : -4] });
  return (
    <Animated.View style={[style, { transform: [{ translateY }] }]}>
      <Yachi {...rest} />
    </Animated.View>
  );
}

/** 야치와 말풍선(움직임 포함). 말투는 짧은 반말 한두 문장. */
export function YachiTalk({
  expression = 'guide',
  glow,
  motion = 'none',
  size = 72,
  label,
  children,
  style,
}: {
  expression?: YachiProps['expression'];
  glow?: YachiProps['glow'];
  motion?: YachiMotionKind;
  size?: number;
  label?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.talk, style]}>
      <MovingYachi expression={expression} glow={glow} motion={motion} size={size} label={label} />
      <View style={styles.bubbleWrap}>
        <View style={styles.tail} />
        <View style={styles.bubble}>
          <Day>{typeof children === 'string' ? <Text variant="lead">{children}</Text> : children}</Day>
        </View>
      </View>
    </View>
  );
}

// ── 불러오는 중, 오류 ──

export function Loading({ text }: { text?: string }) {
  const t = useT();
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={text ?? t('loading.text')}>
      <MovingYachi expression="guide" motion="float" size={88} />
      <Text variant="body" color="ink600" align="center">
        {text ?? t('loading.text')}
      </Text>
    </View>
  );
}

export function ErrorNote({ error, title, onRetry }: { error: unknown; title?: string; onRetry?: () => void }) {
  const t = useT();
  return (
    <YachiNote expression="surprised" title={title ?? t('m.error.title')} body={errorText(error, t)} label={t('pamini.surprised')}>
      {onRetry ? <Button small block={false} variant="secondary" title={t('m.common.retry')} onPress={onRetry} style={styles.retry} /> : null}
    </YachiNote>
  );
}

// ── 구역 제목 ──

export function SectionTitle({ children, right, style }: { children: string; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionRow, style]}>
      <Text variant="section" accessibilityRole="header" style={styles.sectionText}>
        {children}
      </Text>
      {right}
    </View>
  );
}

// ── 실시간 혼잡도·날씨 ──

const CONGEST_TONE: Record<string, { bg: string; fg: 'mint600' | 'lamp700' | 'danger'; border?: string }> = {
  여유: { bg: 'rgba(143, 220, 184, 0.25)', fg: 'mint600' },
  보통: { bg: 'rgba(255, 229, 138, 0.6)', fg: 'lamp700' },
  '약간 붐빔': { bg: 'rgba(255, 157, 138, 0.25)', fg: 'danger' },
  붐빔: { bg: 'rgba(255, 157, 138, 0.25)', fg: 'danger', border: 'rgba(179, 38, 30, 0.5)' },
};

/** 혼잡도 배지. 색과 함께 항상 글자로도 적는다. level은 서울시 응답의 한국어 값이고 글자만 화면 언어로 옮긴다. */
export function CongestBadge({ level }: { level: string }) {
  const t = useT();
  const tone = Object.hasOwn(CONGEST_TONE, level) ? CONGEST_TONE[level] : null;
  const fg = tone?.fg ?? 'ink700';
  return (
    <View style={[styles.congest, { backgroundColor: tone?.bg ?? 'transparent', borderColor: tone ? (tone.border ?? 'transparent') : tint(0.2) }]}>
      <View style={[styles.congestDot, { backgroundColor: colors[fg] }]} />
      <Text variant="caption" weight="semibold" color={fg} style={styles.congestText}>
        {congestText(level, t)}
      </Text>
    </View>
  );
}

/**
 * 혼잡도와 날씨 한 줄. compact(카드)는 "샘플"·"갱신 지연"만 덧붙이고,
 * 전체(상세)는 측정 장소와 기준 시각, 실시간이 아니라는 표시를 함께 적는다.
 */
export function LiveLine({ live, compact = false }: { live: Live | null; compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  if (!live) {
    return compact ? null : (
      <Text variant="caption" color="ink500">
        {t('live.none')}
      </Text>
    );
  }
  const weather = weatherText(live, t);
  const notLive = live.source === 'SAMPLE' ? t('live.sample') : live.stale ? t('live.delayed') : null;
  return (
    <View style={styles.liveRow}>
      <CongestBadge level={live.level} />
      {weather ? (
        <Text variant="caption" color="ink600">
          {weather}
        </Text>
      ) : null}
      {compact ? (
        notLive ? (
          <Text variant="caption" color="ink500">
            · {notLive}
          </Text>
        ) : null
      ) : (
        <Text variant="caption" color="ink500" style={styles.liveMeta}>
          {live.hotspotName} · {formatKstShort(new Date(live.observedAt), locale)}
          {notLive ? ` (${notLive}${live.source === 'SAMPLE' ? t('live.notRealtimeSuffix') : ''})` : ''}
        </Text>
      )}
    </View>
  );
}

// ── 데이터 기준 ──

/**
 * 데이터 기준 시각과 출처. 공공데이터를 보여 주는 화면에 한 줄로 붙인다.
 * 샘플 스냅샷으로 동작 중이면 "샘플 스냅샷" 표시와 "(샘플, 실시간 아님)"을 적는다. 이 줄은 글을 줄일 때도 빼지 않는다(DESIGN.md).
 */
export function DataStampLine({ stamp, show, style }: { stamp: DataStampInfo | undefined; show: ('quarterly' | 'realtime')[]; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const locale = useLocale();
  if (!stamp) return null;
  const parts: string[] = [];
  if (show.includes('quarterly')) {
    parts.push(
      stamp.quarterly
        ? `${t('m.data.quarterly', { quarter: locale === 'ko' ? quarterLabel(stamp.quarterly.quarter) : quarterText(stamp.quarterly.quarter) })}${stamp.quarterly.mode === 'SAMPLE' ? t('m.data.sampleParen') : ''}`
        : t('m.data.quarterly.pending'),
    );
  }
  if (show.includes('realtime')) {
    parts.push(
      stamp.realtime
        ? `${t('data.realtime', { time: formatKstShort(new Date(stamp.realtime.lastSuccessAt), locale) })}${stamp.realtime.mode === 'SAMPLE' ? t('data.realtime.sample') : ''}`
        : t('data.realtime.pending'),
    );
  }
  const sample = (show.includes('quarterly') && stamp.quarterly?.mode === 'SAMPLE') || (show.includes('realtime') && stamp.realtime?.mode === 'SAMPLE');
  return (
    <View style={[styles.stampRow, style]}>
      {sample ? <SampleBadge label={t('data.sampleBadge')} /> : null}
      <Text variant="caption" color="ink500" style={styles.stampText}>
        <Text variant="caption" color="ink600" weight="semibold">
          {t('data.title')}
        </Text>{' '}
        {parts.join(' · ')} {t('data.source')}
      </Text>
    </View>
  );
}

/** 분기 코드(20262) → "2026 Q2" (영어·일본어 화면) */
function quarterText(q: string): string {
  const m = /^(\d{4})([1-4])$/.exec(q);
  return m ? `${m[1]} Q${m[2]}` : q;
}

// ── 별점 ──

const STAR = 'm10 1.8 2.5 5.3 5.7.7-4.2 4 1.1 5.7L10 14.7 4.9 17.5 6 11.8 1.8 7.8l5.7-.7z';

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const t = useT();
  const full = Math.round(value);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('stars.aria', { value })} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Svg key={i} width={size} height={size} viewBox="0 0 20 20">
          <Path d={STAR} fill={i <= full ? colors.lamp500 : colors.ink200} />
        </Svg>
      ))}
    </View>
  );
}

// ── 미터: 이름·수치·막대를 한 줄씩. 막대는 한 가지 색만 쓰고 값은 항상 글자로도 적는다 ──

export function MeterRow({ label, value, max = 100, figure, children }: { label: string; value: number; max?: number; figure: string; children?: ReactNode }) {
  const night = useNight();
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <View style={styles.meter}>
      <View style={styles.meterHead}>
        <Text variant="lead" weight="semibold" style={styles.meterLabel}>
          {label}
        </Text>
        <Text variant="lead" weight="bold" tabular>
          {figure}
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${label} ${figure}`}
        accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(value) }}
        style={[styles.meterTrack, night && { backgroundColor: NIGHT.fill }]}
      >
        <View style={[styles.meterFill, night && { backgroundColor: '#B9C2FF' }, { width: `${pct}%` }]} />
      </View>
      {typeof children === 'string' ? (
        <Text variant="label" color="ink600">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

// ── 접는 상자 ──

export function Collapsible({ title, right, children, initialOpen = false }: { title: string; right?: string; children: ReactNode; initialOpen?: boolean }) {
  const night = useNight();
  const [open, setOpen] = useState(initialOpen);
  return (
    <View style={[styles.fold, night && styles.foldNight]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={right ? `${title}, ${right}` : title}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.foldHead, pressed && styles.pressed]}
      >
        <Text variant="body" weight="semibold" color="ink800" style={styles.foldTitle}>
          {title}
        </Text>
        {right ? (
          <Text variant="label" color="ink600" tabular>
            {right}
          </Text>
        ) : null}
        <View style={open ? styles.chevronOpen : styles.chevronClosed}>
          <Icon name="chevron" size={16} color="ink500" />
        </View>
      </Pressable>
      {open ? <View style={styles.foldBody}>{children}</View> : null}
    </View>
  );
}

// ── 줄 링크: 카드 안의 한 줄(왼쪽 아이콘, 제목, 보조 글, 오른쪽 갈매기표) ──

export function RowLink({
  icon,
  left,
  title,
  sub,
  onPress,
  accessibilityLabel,
}: {
  icon?: IconName;
  left?: ReactNode;
  title: string;
  sub?: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? (sub ? `${title}, ${sub}` : title)}
      onPress={onPress}
      style={({ pressed }) => [styles.rowLink, pressed && styles.rowPressed]}
    >
      {left ?? (icon ? <Icon name={icon} size={20} color="ink700" /> : null)}
      <View style={styles.rowText}>
        <Text variant="body" weight="semibold">
          {title}
        </Text>
        {sub ? (
          <Text variant="label" color="ink600">
            {sub}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron" size={18} color="ink300" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  talk: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bubbleWrap: { flexShrink: 1, flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 },
  tail: { width: 0, height: 0, marginBottom: 9, borderTopWidth: 12, borderTopColor: 'transparent', borderRightWidth: 8, borderRightColor: colors.lamp200 },
  bubble: { flexShrink: 1, backgroundColor: colors.lamp200, borderRadius: radius.md, borderBottomLeftRadius: 4, paddingHorizontal: 16, paddingVertical: 12 },

  loading: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  retry: { alignSelf: 'center', marginTop: 8 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  sectionText: { flexShrink: 1 },

  congest: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  congestDot: { width: 6, height: 6, borderRadius: 3 },
  congestText: { lineHeight: 16 },
  liveRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  liveMeta: { flexShrink: 1 },

  stampRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4 },
  stampText: { flexShrink: 1 },

  stars: { flexDirection: 'row', alignItems: 'center', gap: 2 },

  meter: { gap: 6, paddingVertical: 12 },
  meterHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  meterLabel: { flexShrink: 1 },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: tint(0.1), overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: colors.night900 },

  foldNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  fold: { borderRadius: radius.xl, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, overflow: 'hidden' },
  foldHead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  foldTitle: { flex: 1 },
  foldBody: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.14), padding: 16, gap: 10 },
  chevronClosed: { transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },
  pressed: { opacity: 0.7 },

  rowLink: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowPressed: { backgroundColor: tint(0.04) },
  rowText: { flex: 1, gap: 1 },
});
