// 시민의 탭: 찜한 콘텐츠. 찜 목록(콘텐츠 id)은 이 기기에만 있고, 그 id로 콘텐츠를 받아 온다(GET /events?ids=). 끝난 콘텐츠는 "지난 콘텐츠"로 따로 묶는다.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Screen, YachiNote } from '@/components';
import { useEventsByIds } from '@/features/citizen/api';
import { EventCard } from '@/features/citizen/EventCard';
import { ErrorNote, Loading, SectionTitle, useNow } from '@/features/citizen/ui';
import { useT } from '@/i18n';
import { useFavorites } from '@/stores';

export default function FavoritesTab() {
  const t = useT();
  const router = useRouter();
  const now = useNow();
  const { ids } = useFavorites();
  const { data, error, isPending, refetch } = useEventsByIds(ids);

  // 찜한 순서(최근 것이 앞)대로 보인다. 찜을 푼 콘텐츠는 응답에 남아 있어도 뺀다
  const byId = new Map((data?.events ?? []).map((e) => [e.id, e]));
  const shown = ids.flatMap((id) => byId.get(id) ?? []);
  const upcoming = shown.filter((e) => e.bucket !== null || new Date(e.startAt).getTime() > now.getTime());
  const past = shown.filter((e) => !upcoming.includes(e));

  return (
    <Screen title={t('fav.title')} subtitle={t('fav.desc')}>
      {ids.length > 0 && !data ? (
        isPending ? (
          <Loading text={t('fav.loading')} />
        ) : (
          <Card>
            <ErrorNote error={error} title={t('fav.error.title')} onRetry={() => void refetch()} />
          </Card>
        )
      ) : shown.length === 0 ? (
        <Card>
          <YachiNote expression="sleepy" title={t('fav.empty.title')} body={`${t('fav.empty.pre')}${t('fav.empty.link')}${t('fav.empty.post')}`} label={t('pamini.sleepy')} />
          <Button variant="secondary" title={t('guide.citizen.cta')} onPress={() => router.navigate('/(citizen)')} />
        </Card>
      ) : (
        <>
          {upcoming.length ? (
            <View style={styles.list}>
              {upcoming.map((e) => (
                <EventCard key={e.id} event={e} now={now} />
              ))}
            </View>
          ) : null}
          {past.length ? (
            <>
              <SectionTitle style={upcoming.length ? styles.past : undefined}>{t('fav.past')}</SectionTitle>
              <View style={styles.list}>
                {past.map((e) => (
                  <EventCard key={e.id} event={e} now={now} dimmed />
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  past: { marginTop: 28 },
});
