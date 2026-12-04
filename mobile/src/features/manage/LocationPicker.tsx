// 위치 고르기: 지도를 누르면 그 자리에 핀이 찍히고 위도·경도 칸이 채워진다. 칸에 직접 적어도 된다.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, type MapPressEvent } from 'react-native-maps';
import { Text, TextField } from '@/components';
import { colors, radius, tint } from '@/theme';

const SEOUL = { latitude: 37.5665, longitude: 126.978 };

export interface LocationPickerProps {
  lat: string;
  lng: string;
  onChange: (lat: string, lng: string) => void;
  error?: string | null;
}

export function LocationPicker({ lat, lng, onChange, error }: LocationPickerProps) {
  const map = useRef<MapView>(null);
  const la = Number(lat);
  const lo = Number(lng);
  const valid = lat.trim() !== '' && lng.trim() !== '' && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  // 지도가 처음 보일 자리. 좌표가 있으면 그 자리를 가까이, 없으면 서울 전체를 보인다
  const [initialRegion] = useState(() => (valid ? { latitude: la, longitude: lo, latitudeDelta: 0.01, longitudeDelta: 0.01 } : { ...SEOUL, latitudeDelta: 0.22, longitudeDelta: 0.22 }));

  // 칸에 적은 좌표가 바뀌면 지도를 그 자리로 옮긴다(확대 정도는 그대로 둔다)
  useEffect(() => {
    if (valid) map.current?.animateCamera({ center: { latitude: la, longitude: lo } }, { duration: 250 });
  }, [valid, la, lo]);

  const onPress = (e: MapPressEvent) => {
    const c = e.nativeEvent.coordinate;
    onChange(c.latitude.toFixed(6), c.longitude.toFixed(6));
  };

  return (
    <View>
      <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
        위치
      </Text>
      <View style={styles.mapBox}>
        <MapView
          ref={map}
          style={styles.map}
          accessibilityLabel="위치 선택 지도. 누른 자리에 핀이 찍혀요."
          initialRegion={initialRegion}
          onPress={onPress}
          showsPointsOfInterests={false}
          toolbarEnabled={false}
        >
          {valid ? <Marker coordinate={{ latitude: la, longitude: lo }} title="고른 위치" /> : null}
        </MapView>
      </View>
      <Text variant="label" color="ink600" style={styles.hint}>
        지도를 눌러 찍거나 위도·경도를 적어 주세요.
      </Text>
      <View style={styles.row}>
        <TextField label="위도" value={lat} onChangeText={(v) => onChange(v, lng)} keyboardType="numbers-and-punctuation" placeholder="37.5665" containerStyle={styles.half} style={error ? styles.invalid : undefined} />
        <TextField label="경도" value={lng} onChangeText={(v) => onChange(lat, v)} keyboardType="numbers-and-punctuation" placeholder="126.9780" containerStyle={styles.half} style={error ? styles.invalid : undefined} />
      </View>
      {error ? (
        <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  mapBox: { height: 240, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: tint(0.08) },
  map: { flex: 1 },
  hint: { marginTop: 6 },
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  half: { flex: 1 },
  invalid: { borderColor: colors.danger },
  error: { marginTop: 6 },
});
