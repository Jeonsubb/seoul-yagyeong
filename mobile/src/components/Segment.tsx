// 세그먼트(분할 선택): 옅은 남색 홈 위에서 고른 항목만 흰 면으로 떠오른다. 알약 모양이다.
//   <Segment value={view} onChange={setView} options={[{ value: 'list', label: '목록' }, { value: 'map', label: '지도' }]} />
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, tint } from '@/theme';
import { NIGHT, useNight } from './Night';
import { Text } from './Text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentProps<T extends string> {
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
  /** 기본은 가로를 채우고 항목이 같은 폭을 갖는다. false면 내용 폭만큼만 차지한다 */
  block?: boolean;
  /** 화면 낭독기용 이름 */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Segment<T extends string>({ value, options, onChange, block = true, accessibilityLabel, style }: SegmentProps<T>) {
  const night = useNight();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[styles.track, night && styles.trackNight, !block && styles.inline, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.item, block && styles.itemBlock, on && (night ? styles.itemOnNight : styles.itemOn)]}
          >
            <Text variant="body" weight="semibold" color={on ? 'ink900' : 'ink700'} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignSelf: 'stretch', backgroundColor: tint(0.14), borderRadius: radius.pill, padding: 3 },
  inline: { alignSelf: 'flex-start' },
  item: { minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: 14 },
  itemBlock: { flex: 1 },
  itemOn: { backgroundColor: colors.surface, boxShadow: shadow.segment },
  trackNight: { backgroundColor: NIGHT.fill },
  itemOnNight: { backgroundColor: '#3D44A3' },
});
