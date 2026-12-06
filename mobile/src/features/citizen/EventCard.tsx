// 콘텐츠 카드. 맨 위의 남색 굵은 한 줄로 "언제"를 먼저 읽고, 그 아래에서 "무엇·어디"를 읽는다(날짜 네모 칸을 두지 않는다).
// 진행 중이면 주황 점과 "진행 중 ~22:00"을 적는다. 예시 데이터에는 반드시 예시 표시를 붙인다.
import { startsInLabel } from '@shared/domain/tonight';
import type { Locale } from '@shared/i18n/config';
import { kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Day, Icon, NightArt, SampleBadge, Text, Yachi, NIGHT, useNight } from '@/components';
import { useLocale, useT, type AppTranslate } from '@/i18n';
import { relativeDay } from '@/lib/dates';
import { useFavorites, usePrefs } from '@/stores';
import { colors, radius, shadow, tint } from '@/theme';
import type { EventItem } from './api';
import { LiveLine } from './ui';

/** 카드의 "언제" 한 줄. 진행 중이면 끝나는 시각만, 아니면 "오늘 19:00–22:00" */
export function whenLine(e: { startAt: string; endAt: string; bucket: string | null }, now: Date, locale: Locale, t: AppTranslate): { live: boolean; main: string; tail: string } {
  const start = new Date(e.startAt);
  const end = new Date(e.endAt);
  if (e.bucket === 'NOW') return { live: true, main: t('event.nowShort'), tail: `~${kstTimeStr(end)}` };
  return { live: false, main: `${relativeDay(now, start, locale)} ${kstTimeStr(start)}`, tail: `–${kstTimeStr(end)}` };
}

/** 찜 하트. compact는 카드 구석의 아이콘만, 아니면 글자가 붙은 작은 버튼. 켜진 상태는 채운 하트와 글자("찜했어요")로 함께 알린다. */
export function FavoriteButton({ id, title, compact = false }: { id: string; title: string; compact?: boolean }) {
  const t = useT();
  const { has, toggle } = useFavorites();
  const on = has(id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? t('fav.removeAria', { title }) : t('fav.addAria', { title })}
      onPress={() => toggle(id)}
      hitSlop={compact ? 4 : 0}
      style={({ pressed }) => [compact ? styles.heart : styles.favButton, pressed && styles.pressed]}
    >
      <Icon name="heart" size={compact ? 22 : 20} color={on ? 'coral500' : 'ink700'} filled={on} />
      {compact ? null : (
        <Text variant="body" weight="semibold" color={on ? 'coral500' : 'ink900'}>
          {on ? t('fav.saved') : t('fav.save')}
        </Text>
      )}
    </Pressable>
  );
}

export function EventCard({ event, now, dimmed = false }: { event: EventItem; now: Date; dimmed?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const age = usePrefs().prefs.age;
  const when = whenLine(event, now, locale, t);
  const typeLabel = t(`contentType.${event.typeKey}`);
  const where = `${event.place.name} · ${event.place.district}`;
  const ageFit = age != null && event.ages.includes(age);
  const night = useNight();

  return (
    <View style={[styles.card, night && styles.cardNight, event.recommended && styles.cardRecommended, dimmed && styles.dimmed]}>
      {event.recommended ? (
        <View style={styles.pick}>
          <Day>
            <Yachi expression="excited" size={22} />
            <Text variant="label" weight="semibold" style={styles.pickText}>
              {t('event.paminiPick', { reason: event.recommendReasonKey ? t(event.recommendReasonKey) : '' })}
            </Text>
          </Day>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[when.live ? `${when.main} ${when.tail}` : `${when.main}${when.tail}`, event.title, typeLabel, where, event.sample ? t('sample.badge') : null].filter(Boolean).join(', ')}
        onPress={() => router.push(`/events/${event.id}`)}
        style={({ pressed }) => [styles.body, pressed && !night && styles.bodyPressed]}
      >
        <View style={styles.whenRow}>
          {when.live ? <View style={styles.liveDot} /> : null}
          <Text variant="body" weight="bold" color="night700" tabular style={styles.whenText}>
            {when.main}
            <Text variant="body" weight="semibold" color="ink600" tabular>
              {when.live ? ` ${when.tail}` : when.tail}
            </Text>
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text variant="caption" weight="medium" color="ink600">
            {typeLabel}
          </Text>
          {event.sample ? <SampleBadge label={t('sample.short')} /> : null}
          {ageFit ? (
            <View style={styles.ageBadge}>
              <Day>
                <Text variant="caption" weight="bold" style={styles.ageText}>
                  {t('age.recommended', { age: t(`age.${age}`) })}
                </Text>
              </Day>
            </View>
          ) : null}
        </View>
        <Text variant="lead" weight="bold" style={styles.title}>
          {event.title}
        </Text>
        <Text variant="label" color="ink600" numberOfLines={1} style={styles.where}>
          {where}
        </Text>
        {event.live ? (
          <View style={styles.live}>
            <LiveLine live={event.live} compact />
          </View>
        ) : null}
      </Pressable>
      <View style={[styles.heartWrap, event.recommended && styles.heartWrapPick]}>
        <FavoriteButton id={event.id} title={event.title} compact />
      </View>
    </View>
  );
}

/** "곧 시작"이라고 부를 수 있는 남은 시간(2시간) */
export const SOON_NEAR_MS = 2 * 3_600_000;

/** 큰 그림 카드의 왼쪽 위 상태 한 줄: 진행 중이면 "진행 중 ~22:00", 곧 시작이면 "40분 뒤", 그 밖에는 "내일 19:00" */
function tileStatus(e: EventItem, now: Date, locale: Locale, t: AppTranslate): { live: boolean; text: string } {
  if (e.bucket === 'NOW') return { live: true, text: `${t('event.nowShort')} ~${kstTimeStr(new Date(e.endAt))}` };
  // 곧 시작: 두 시간 안이면 "40분 뒤 시작", 더 남았으면 "오늘 18:00"처럼 시각으로 적는다
  if (e.bucket === 'SOON' && new Date(e.startAt).getTime() - now.getTime() <= SOON_NEAR_MS) return { live: false, text: startsInLabel(now, new Date(e.startAt), locale) };
  return { live: false, text: `${relativeDay(now, new Date(e.startAt), locale)} ${kstTimeStr(new Date(e.startAt))}` };
}

/**
 * 큰 그림 카드(첫 화면 "지금 열린 곳"을 가로로 넘겨 본다). 위는 유형별 밤 풍경 그림이고,
 * 그림 위에 상태(진행 중·곧 시작), 찜 하트, 야치 추천을 얹는다. 아래에 제목과 장소.
 */
export function EventTile({ event, now, width = 248 }: { event: EventItem; now: Date; width?: number }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const status = tileStatus(event, now, locale, t);
  const where = `${event.place.name} · ${event.place.district}`;
  return (
    <View style={{ width }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[status.text, event.title, t(`contentType.${event.typeKey}`), where, event.recommended ? t('event.paminiPick', { reason: event.recommendReasonKey ? t(event.recommendReasonKey) : '' }) : null, event.sample ? t('sample.badge') : null].filter(Boolean).join(', ')}
        onPress={() => router.push(`/events/${event.id}`)}
        style={({ pressed }) => pressed && styles.tilePressed}
      >
        <View style={styles.tileArt}>
          <NightArt type={event.typeKey} style={StyleSheet.absoluteFill} />
          <View style={styles.tileStatus}>
            {status.live ? <View style={styles.liveDot} /> : null}
            <Text variant="caption" weight="bold" color="surface" tabular numberOfLines={1}>
              {status.text}
            </Text>
          </View>
          {event.recommended ? (
            <View style={styles.tilePick}>
              <Day>
                <Text variant="caption" weight="bold" numberOfLines={1}>
                  {t('event.paminiPick', { reason: event.recommendReasonKey ? t(event.recommendReasonKey) : '' })}
                </Text>
              </Day>
            </View>
          ) : null}
        </View>
        <Text variant="lead" weight="heavy" numberOfLines={1} style={styles.tileTitle}>
          {event.title}
        </Text>
        <View style={styles.tileSub}>
          <Text variant="label" color="ink600" numberOfLines={1} style={styles.shrink}>
            {where}
          </Text>
          {event.sample ? <SampleBadge label={t('sample.short')} /> : null}
        </View>
      </Pressable>
      <View style={styles.tileHeart}>
        <Day>
          <FavoriteButton id={event.id} title={event.title} compact />
        </Day>
      </View>
    </View>
  );
}

/** 썸네일 한 줄("이번 주" 목록): 왼쪽 작은 그림, 오른쪽에 언제(남색 굵게)·제목·장소 */
export function EventRow({ event, now }: { event: EventItem; now: Date }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const age = usePrefs().prefs.age;
  const when = whenLine(event, now, locale, t);
  const ageFit = age != null && event.ages.includes(age);
  const where = `${event.place.name} · ${event.place.district}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`${when.main}${when.live ? ' ' : ''}${when.tail}`, event.title, t(`contentType.${event.typeKey}`), where, event.sample ? t('sample.badge') : null].filter(Boolean).join(', ')}
      onPress={() => router.push(`/events/${event.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <NightArt type={event.typeKey} style={styles.thumb} />
      <View style={styles.rowText}>
        <Text variant="label" weight="heavy" color="night700" tabular numberOfLines={1}>
          {when.main}
          {when.live ? ` ${when.tail}` : ''}
        </Text>
        <Text variant="body" weight="bold" numberOfLines={1} style={styles.rowTitle}>
          {event.title}
        </Text>
        <View style={styles.rowMeta}>
          <Text variant="label" color="ink600" numberOfLines={1} style={styles.shrink}>
            {where}
          </Text>
          {event.sample ? <SampleBadge label={t('sample.short')} /> : null}
          {ageFit ? (
            <View style={styles.ageBadge}>
              <Day>
                <Text variant="caption" weight="bold" style={styles.ageText}>
                  {t('age.recommended', { age: t(`age.${age}`) })}
                </Text>
              </Day>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  tilePressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  tileArt: { height: 166, borderRadius: radius.xl, overflow: 'hidden' },
  tileStatus: { position: 'absolute', left: 10, top: 10, maxWidth: 180, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, backgroundColor: colors.night900, paddingHorizontal: 10, paddingVertical: 5 },
  tilePick: { position: 'absolute', left: 10, bottom: 10, maxWidth: '92%', flexDirection: 'row', borderRadius: radius.pill, backgroundColor: colors.lamp300, paddingHorizontal: 10, paddingVertical: 5 },
  tileTitle: { marginTop: 10 },
  tileSub: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  // 하트: 그림 위의 흰 동그라미(터치 영역 44)
  tileHeart: { position: 'absolute', top: 4, right: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255, 255, 255, 0.9)', transform: [{ scale: 0.82 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, borderRadius: radius.lg },
  rowPressed: { backgroundColor: tint(0.04) },
  thumb: { width: 72, height: 72, borderRadius: 18 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { marginTop: 1 },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: tint(0.09), boxShadow: shadow.card, overflow: 'hidden' },
  cardNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  cardRecommended: { borderColor: colors.lamp500 },
  dimmed: { opacity: 0.7 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lamp200, paddingHorizontal: 16, paddingVertical: 6 },
  pickText: { flexShrink: 1 },
  body: { paddingHorizontal: 20, paddingVertical: 16 },
  bodyPressed: { backgroundColor: '#F1F2FB' },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 36, marginBottom: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.morning },
  whenText: { flexShrink: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingRight: 36 },
  ageBadge: { borderRadius: radius.pill, backgroundColor: colors.lamp300, paddingHorizontal: 8, paddingVertical: 2 },
  ageText: { fontSize: 11, lineHeight: 14 },
  title: { marginTop: 4 },
  where: { marginTop: 2 },
  live: { marginTop: 8 },
  heartWrap: { position: 'absolute', top: 4, right: 4 },
  heartWrapPick: { top: 38 },
  heart: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  favButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.md, backgroundColor: tint(0.14), paddingHorizontal: 14 },
  pressed: { opacity: 0.6 },
});
