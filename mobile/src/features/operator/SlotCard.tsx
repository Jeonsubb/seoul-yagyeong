// 슬롯 요약 카드(자리 찾기 목록). 언제 → 비용·예시 → 거점 → 자리 종류·자리 이름 → 설비 → 허용 유형·마감 순으로 적는다.
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { PLACE_CATEGORY_LABEL } from '@shared/domain/place-categories';
import { dDayLabel } from '@shared/time';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, SampleBadge, Text } from '@/components';
import type { SlotListItem } from './api';
import { DropIcon, FeeChip, feeText, whenLine } from './ui';

export function SlotCard({ slot, onPress }: { slot: SlotListItem; onPress: () => void }) {
  const recruiting = slot.status === 'RECRUITING';
  const when = whenLine(slot);
  const deadline = recruiting ? dDayLabel(new Date(), new Date(slot.applyDeadline)) : '';
  const types = slot.allowedTypes.map((t) => CONTENT_TYPE_LABEL[t]).join(' · ');
  const category = PLACE_CATEGORY_LABEL[slot.place.category] ?? '';
  const a11y = [
    when,
    feeText(slot),
    slot.sample ? '예시 데이터' : '',
    slot.place.name,
    category,
    slot.title,
    `${slot.areaSqm}제곱미터`,
    slot.hasPower ? '전기' : '',
    slot.hasWater ? '수도' : '',
    `허용 콘텐츠 유형 ${types}`,
    deadline ? `모집 마감 ${deadline}` : '',
    `지원 ${slot.applicantCount}건`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card onPress={onPress} accessibilityLabel={a11y} accessibilityHint="자리 조건을 보고 지원해요">
      <Text weight="bold" tabular color="night700">
        {when}
      </Text>
      <View style={styles.chips}>
        <FeeChip slot={slot} />
        {slot.sample ? <SampleBadge label="예시" /> : null}
      </View>
      <Text variant="lead" weight="bold" style={styles.place}>
        {slot.place.name}
      </Text>
      <Text variant="label" weight="medium" color="ink600" style={styles.sub}>
        {category ? `${category} · ` : ''}
        {slot.title}
      </Text>
      <View style={styles.facts}>
        <Text variant="label" color="ink700" tabular>
          {slot.areaSqm}㎡
        </Text>
        {slot.hasPower ? (
          <View style={styles.fact}>
            <Icon name="bolt" size={13} color="lamp500" />
            <Text variant="label" color="ink700">
              전기
            </Text>
          </View>
        ) : null}
        {slot.hasWater ? (
          <View style={styles.fact}>
            <DropIcon size={13} />
            <Text variant="label" color="ink700">
              수도
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.bottom}>
        <Text variant="caption" color="ink500" numberOfLines={1} style={styles.types}>
          {types}
        </Text>
        <Text variant="caption" weight="semibold" color="ink700" tabular>
          {deadline ? `${deadline} · ` : ''}지원 {slot.applicantCount}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 },
  place: { marginTop: 8 },
  sub: { fontSize: 14, lineHeight: 20 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, marginTop: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  types: { flex: 1 },
});
