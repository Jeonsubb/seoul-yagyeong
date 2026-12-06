// 오늘 밤: 서울 야경 카드, 한 줄 밤 시간표, 오늘 밤 콘텐츠(유형 칩, 지금 열린 곳 큰 카드, 이번 주 목록), 데이터 기준, 함께하기.
// 두 곳에서 쓴다.
//   - 시민의 첫 탭(app/(citizen)/index.tsx)
//   - 셀러·호스트·운영자의 "오늘 밤 둘러보기"(app/tonight.tsx, browse): 뒤로 가기 바로 띄우고, 시민에게만 뜻이 있는
//     처음 안내·함께하기·QR·앱 가이드는 뺀다. 시민에게 보이는 콘텐츠 부분은 같다.
// 상단 바 오른쪽에는 QR 찍기만 둔다(맞춤 설정은 더보기 탭에 있다).
// 화면 끝에는 "서울시 공식 서비스가 아니며…" 고지가 붙는다.
import { homeHeadline, splitMark, weatherText } from '@shared/i18n/labels';
import { formatWeekday, kstTimeStr } from '@shared/time';
import { useRouter, type Href } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { BarButton, Card, Divider, Icon, Screen, Skyline, Text } from '@/components';
import { useEvents, useMeta } from '@/features/citizen/api';
import { NightTimeline } from '@/features/citizen/NightTimeline';
import { Onboarding } from '@/features/citizen/Onboarding';
import { TonightView } from '@/features/citizen/TonightView';
import { DataStampLine, ErrorNote, Loading, RowLink, SectionTitle, useNow } from '@/features/citizen/ui';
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
  // 헤드라인: 묻는 말 대신 지금의 상태. 곧 시작이면 가장 이른 시작 시각을 적는다
  const firstSoon = events.filter((e) => e.bucket === 'SOON').sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];
  const [headA, headMark, headB] = splitMark(homeHeadline(counts, firstSoon ? kstTimeStr(new Date(firstSoon.startAt)) : null, t));
  // 지붕 위의 야치: 진행 중이면 초롱이 가장 밝고, 곧 시작이면 중간, 조용하면 졸고 있다
  const perch = counts.NOW > 0 ? ({ expression: 'excited', glow: 3 } as const) : counts.SOON > 0 ? ({ expression: 'default', glow: 2 } as const) : ({ expression: 'sleepy', glow: 0 } as const);

  return (
    <Screen
      backLabel={browse ? t('m.common.back') : undefined}
      disclaimer
      barRight={
        browse ? null : (
          <BarButton icon="qr" label={t('m.scan.title')} onPress={() => router.push('/scan')} />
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
          <Text variant="hero" accessibilityRole="header" style={styles.heroTitle}>
            {headA}
            {headMark ? <Text variant="hero" style={styles.mark}>{headMark}</Text> : null}
            {headB}
          </Text>
        </View>
        <View style={styles.skyline}>
          <Skyline height={120} perch={data ? perch : undefined} />
        </View>
      </View>

      {data ? <NightTimeline events={events} now={clock} compact /> : null}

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
  heroBody: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 132 },
  weekday: { fontSize: 14 },
  heroTitle: { marginTop: 6, fontSize: 30, lineHeight: 38 },
  // 형광펜: 글자 뒤에 등불 노랑을 깐다(글자 안의 Text라 아래쪽만 칠할 수 없어서 옅은 면 전체로 칠한다)
  mark: { fontSize: 30, lineHeight: 38, backgroundColor: colors.lamp300 },
  skyline: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  error: { marginTop: 12 },
  stamp: { marginTop: 16 },
  sectionTitle: { marginTop: 36 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowPressed: { backgroundColor: tint(0.04) },
  rowTitle: { width: 96 },
  rowDesc: { flex: 1 },
  guide: { marginTop: 12 },
});
