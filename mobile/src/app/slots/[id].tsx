// 슬롯 상세와 지원(탭 밖). 셀러의 자리 찾기 카드와 홈의 지원 현황에서 연다.
// 공유된 링크로 시민이 열 수도 있어서 로그인 없이 볼 수 있고, 그때는 "로그인하고 지원하기"·"셀러로 가입"을 보인다.
// 로그인하면 지원 가능 여부가 채워진다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Card, Screen, YachiNote } from '@/components';
import { fetchSlot } from '@/features/operator/api';
import { SlotDetailView } from '@/features/operator/SlotDetail';
import { LoadError } from '@/features/operator/ui';
import { colors } from '@/theme';

export default function SlotDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  // 로그인 상태가 바뀌면 내 지원서와 지원 가능 여부가 달라지므로 다시 받는다
  const q = useQuery({ queryKey: ['slot', id, user?.id ?? null], queryFn: ({ signal }) => fetchSlot(id, signal), enabled: !!id });

  if (q.data) return <SlotDetailView key={`${q.data.slot.id}:${user?.id ?? ''}`} data={q.data} slotId={q.data.slot.id} />;

  const notFound = isApiError(q.error) && q.error.isNotFound;
  return (
    <Screen backLabel="자리 찾기">
      {q.isError ? (
        <Card>
          {notFound ? (
            <YachiNote expression="sleepy" label="졸린 야치" title="자리를 찾을 수 없어요" body="모집이 끝났거나 내려간 자리예요." />
          ) : (
            <LoadError error={q.error} onRetry={() => void q.refetch()} />
          )}
        </Card>
      ) : (
        <View style={styles.loading} accessibilityLabel="불러오는 중">
          <ActivityIndicator color={colors.night700} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 80, alignItems: 'center' },
});
