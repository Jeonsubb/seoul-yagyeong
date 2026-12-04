// 오늘 밤: 서울 야경 카드, 밤 시간표, 숫자 셋, 도장판 입구, 오늘 밤 콘텐츠(지도·목록), 데이터 기준, 함께하기.
// 두 곳에서 쓴다.
//   - 시민의 첫 탭(app/(citizen)/index.tsx)
//   - 셀러·호스트·운영자의 "오늘 밤 둘러보기"(app/tonight.tsx, browse): 뒤로 가기 바로 띄우고, 시민에게만 뜻이 있는
//     처음 안내·도장판 입구·함께하기·QR·앱 가이드는 뺀다. 시민에게 보이는 콘텐츠 부분은 같다.
// 화면 끝에는 "서울시 공식 서비스가 아니며…" 고지가 붙는다.
import { weatherText } from '@shared/i18n/labels';
import { formatWeekday } from '@shared/time';
import { useRouter, type Href } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { BarButton, Card, Divider, Icon, Screen, Skyline, Text } from '@/components';
import { useEvents, useMeta } from '@/features/citizen/api';
import { NightTimeline } from '@/features/citizen/NightTimeline';
import { Onboarding } from '@/features/citizen/Onboarding';
import { StampEntry } from '@/features/citizen/stampParts';
import { TonightView } from '@/features/citizen/TonightView';
import { DataStampLine, ErrorNote, Loading, RowLink, SectionTitle, useNow, YachiTalk } from '@/features/citizen/ui';
import { useLocale, useT, type AppMessageKey } from '@/i18n';
import { colors, radius, tint } from '@/theme';

// 함께하기: 자리 찾기·거점 관리·입지 점수는 셀러·호스트의 앱에 있다. 시민은 로그인 화면(예시 계정, 가입하기)으로 간다
const JOIN: { href: Href; title: AppMessageKey; desc: AppMessageKey }[] = [
  { href: '/login', title: 'home.join.operator.title', desc: 'home.join.operator.desc' },
  { href: '/login', title: 'home.join.manager.title', desc: 'home.join.manager.desc' },
  { href: '/login', title: 'home.join.score.title', desc: 'home.join.score.desc' },
];

export function TonightScreen({ browse = false }: { browse?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const clock = useNow();
  const { data, error, isPending, isRefetching, refetch } = useEvents();
  const meta = useMeta();

  const events = data?.events ?? [];
  const counts = data?.counts ?? { NOW: 0, SOON: 0, WEEK: 0 };
  const weather = data?.weather ? weatherText(data.weather, t) : '';
  const weatherStale = data?.weather ? data.weather.source === 'SAMPLE' || data.weather.stale : false;

  return (
    <Screen
      backLabel={browse ? t('m.common.back') : undefined}
      disclaimer
      barRight={
        browse ? null : (
          <>
            <BarButton icon="qr" label={t('m.scan.title')} onPress={() => router.push('/scan')} />
            <BarButton icon="settings" label={t('prefs.title')} onPress={() => router.push('/settings')} />
          </>
        )
      }
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={isRefetching}
            tintColor={colors.night700}
            onRefresh={() => {
              void refetch();
              void meta.refetch();
            }}
          />
        ),
      }}
    >
      {browse ? null : <Onboarding />}

      {/* 서울 야경 카드: 해 질 무렵의 하늘 아래에 직접 그린 서울 풍경을 깐다. 하늘의 색 변화는 이 카드에만 쓴다 */}
      <View style={styles.hero}>
        <View style={styles.heroBody}>
          <Text variant="label" weight="medium" color="ink700" style={styles.weekday}>
            {formatWeekday(clock, locale)}
            {weather ? ` · ${weather}` : ''}
            {weather && weatherStale ? t('live.notRealtimeParen') : ''}
          </Text>
          <View accessible accessibilityRole="header" accessibilityLabel={t('home.title.lead') + t('home.title.highlight')} style={styles.heroTitle}>
            <Text variant="hero">{t('home.title.lead')}</Text>
            <View>
              {/* 형광펜 밑줄: 글자 아래쪽 38%에 등불 노랑을 깐다 */}
              <View style={styles.highlight} />
              <Text variant="hero">{t('home.title.highlight')}</Text>
            </View>
          </View>
          <YachiTalk
            style={styles.says}
            expression={!data ? 'guide' : counts.NOW > 0 ? 'excited' : counts.SOON > 0 ? 'guide' : 'sleepy'}
            motion={!data ? 'none' : counts.NOW > 0 ? 'bounce' : counts.SOON > 0 ? 'none' : 'float'}
          >
            {!data
              ? t('onboarding.citizen.title')
              : counts.NOW > 0
                ? t('home.pamini.now', { n: counts.NOW })
                : counts.SOON > 0
                  ? t('home.pamini.soon', { n: counts.SOON })
                  : t('home.pamini.quiet')}
          </YachiTalk>
        </View>
        <View style={styles.skyline}>
          <Skyline height={120} />
        </View>
      </View>

      {data ? (
        <>
          <NightTimeline events={events} now={clock} />

          <Card flush style={styles.counts}>
            {(['NOW', 'SOON', 'WEEK'] as const).map((b, i) => (
              <View key={b} accessible accessibilityLabel={`${t(`bucket.${b}`)} ${t('count.spots', { n: counts[b] })}`} style={[styles.count, i > 0 && styles.countDivider]}>
                <Text variant="caption" weight="medium" color="ink600" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {t(`bucket.${b}`)}
                </Text>
                <Text weight="bold" tabular style={styles.countNumber}>
                  {counts[b]}
                  <Text variant="caption" weight="medium" color="ink600">
                    {' '}
                    {t('unit.spot', { n: counts[b] })}
                  </Text>
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {browse ? null : <StampEntry now={clock} />}

      {data ? (
        <TonightView events={events} now={clock} />
      ) : isPending ? (
        <Loading />
      ) : (
        <Card style={styles.error}>
          <ErrorNote error={error} onRetry={() => void refetch()} />
        </Card>
      )}

      {/* 데이터 기준과 출처. 샘플 스냅샷이면 "샘플, 실시간 아님"이 붙는다. 글을 줄일 때도 빼지 않는다 */}
      <DataStampLine stamp={meta.data?.dataStamp} show={['realtime']} style={styles.stamp} />

      {browse ? null : (
        <>
          <SectionTitle style={styles.sectionTitle}>{t('home.join.title')}</SectionTitle>
          <Card flush>
            {JOIN.map((row, i) => (
              <View key={row.title}>
                {i > 0 ? <Divider inset={16} /> : null}
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`${t(row.title)}, ${t(row.desc)}`}
                  onPress={() => router.push(row.href)}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <Text variant="label" weight="medium" color="ink600" style={styles.rowTitle}>
                    {t(row.title)}
                  </Text>
                  <Text variant="lead" weight="semibold" style={styles.rowDesc}>
                    {t(row.desc)}
                  </Text>
                  <Icon name="chevron" size={18} color="ink300" />
                </Pressable>
              </View>
            ))}
          </Card>

          <Card flush style={styles.guide}>
            <RowLink icon="flag" title={t('guide.title')} sub={t('guide.desc')} onPress={() => router.push('/guide')} />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xxl,
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(180deg, #E3E8FF 0%, #EFE6F6 52%, #FFE4BD 100%)',
  },
  heroBody: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 104 },
  weekday: { fontSize: 14 },
  heroTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 4 },
  highlight: { position: 'absolute', left: 0, right: 0, bottom: 3, height: '38%', backgroundColor: colors.lamp300 },
  says: { marginTop: 16 },
  skyline: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  counts: { marginTop: 12, flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 14, gap: 2 },
  countDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: tint(0.18) },
  countNumber: { fontSize: 24, lineHeight: 30 },
  error: { marginTop: 12 },
  stamp: { marginTop: 16 },
  sectionTitle: { marginTop: 32 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowPressed: { backgroundColor: tint(0.04) },
  rowTitle: { width: 96 },
  rowDesc: { flex: 1 },
  guide: { marginTop: 12 },
});
