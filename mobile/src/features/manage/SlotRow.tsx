// 거점 상세의 슬롯 한 줄. 맨 위에 날짜를 남색 굵은 글씨 한 줄로 적는다(카드에 날짜 네모 칸을 두지 않는다).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { feeLabel } from '@shared/domain/fees';
import { formatKstRange } from '@shared/time';
import { Card, Chip, Icon, SampleBadge, Text } from '@/components';
import type { SlotWithCount } from './api';

export function SlotRow({ slot }: { slot: SlotWithCount }) {
  const router = useRouter();
  const when = formatKstRange(new Date(slot.startAt), new Date(slot.endAt));
  const types = slot.allowedTypes.length ? `${CONTENT_TYPE_LABEL[slot.allowedTypes[0]]}${slot.allowedTypes.length > 1 ? ` 외 ${slot.allowedTypes.length - 1}` : ''}` : null;
  const open = slot.status === 'RECRUITING' || slot.status === 'REVIEWING';
  return (
    <Card
      onPress={() => router.push({ pathname: '/manage/slots/[id]', params: { id: slot.id } })}
      accessibilityLabel={`${when}, ${slot.title}${open ? `, 지원 ${slot.applicantCount}명` : ''}`}
      style={styles.card}
    >
      <View style={styles.main}>
        <Text variant="body" weight="bold" color="night700" tabular>
          {when}
        </Text>
        <Text variant="lead" weight="semibold" numberOfLines={2} style={styles.title}>
          {slot.title}
        </Text>
        <View style={styles.chips}>
          <Chip label={feeLabel(slot.feeType, slot.amount, slot.sharePct)} />
          {types ? <Chip label={types} /> : null}
          {open ? <Chip label={`지원 ${slot.applicantCount}명`} tone={slot.applicantCount > 0 ? 'night' : 'default'} /> : null}
          {slot.sample ? <SampleBadge /> : null}
        </View>
      </View>
      <Icon name="chevron" size={18} color="ink500" />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16 },
  main: { flex: 1 },
  title: { marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 },
});
