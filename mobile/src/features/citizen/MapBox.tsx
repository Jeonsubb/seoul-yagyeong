// 지도(react-native-maps). 핀, 원(상권의 근사 표시), 이어 간 길을 그린다.
// - 핀은 색만으로 구분하지 않는다: 추천 핀은 더 크고 노란 불빛 테두리가 있고, 순서가 있는 핀은 숫자를 적는다.
// - "내 위치"는 누를 때만 권한을 묻는다. 위치는 기기에서만 쓰고 서버로 보내지 않는다.
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle, Marker, Polyline, type Region } from 'react-native-maps';
import { Icon, Text, Day } from '@/components';
import { useT } from '@/i18n';
import { colors, radius, shadow } from '@/theme';

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  /** 화면 낭독기와 말풍선에 쓰는 이름 */
  title: string;
  description?: string;
  /** recommend: 오늘 밤 추천(밝은 핀), outside: 서울의 다른 밤(공공데이터, 흰 바탕의 작은 핀) */
  tone?: 'event' | 'recommend' | 'outside';
  selected?: boolean;
  /** 핀 안에 적는 짧은 글자(순서 번호) */
  label?: string;
  onPress?: () => void;
}

export interface MapCircle {
  id: string;
  lat: number;
  lng: number;
  radiusM: number;
  color: string;
}

export interface MapBoxProps {
  ariaLabel: string;
  pins?: MapPin[];
  circles?: MapCircle[];
  /** 이어 간 길(핀을 순서대로 잇는 선) */
  path?: { lat: number; lng: number }[];
  height?: number;
  /** "내 위치" 버튼을 보인다 */
  showLocate?: boolean;
  /** 점이 하나뿐일 때의 확대 정도(위도 폭) */
  singleDelta?: number;
  style?: StyleProp<ViewStyle>;
}

/** '#8A5B08' → 'rgba(138, 91, 8, 0.55)' */
function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const SEOUL: Region = { latitude: 37.5665, longitude: 126.978, latitudeDelta: 0.32, longitudeDelta: 0.32 };

/** 모든 점이 들어오는 영역. 점이 없으면 서울 전체 */
function fit(points: { lat: number; lng: number; padM?: number }[], singleDelta: number): Region {
  if (points.length === 0) return SEOUL;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    // 원은 반지름만큼 넓혀 잡는다(위도 1도 ≈ 111km)
    const pad = (p.padM ?? 0) / 111_000;
    minLat = Math.min(minLat, p.lat - pad);
    maxLat = Math.max(maxLat, p.lat + pad);
    minLng = Math.min(minLng, p.lng - pad * 1.25);
    maxLng = Math.max(maxLng, p.lng + pad * 1.25);
  }
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(singleDelta, (maxLat - minLat) * 1.5),
    longitudeDelta: Math.max(singleDelta, (maxLng - minLng) * 1.5),
  };
}

export function MapBox({ ariaLabel, pins = [], circles = [], path, height = 300, showLocate = false, singleDelta = 0.02, style }: MapBoxProps) {
  const t = useT();
  const ref = useRef<MapView>(null);
  const [showMe, setShowMe] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const region = useMemo(
    () => fit([...pins.map((p) => ({ lat: p.lat, lng: p.lng })), ...circles.map((c) => ({ lat: c.lat, lng: c.lng, padM: c.radiusM }))], singleDelta),
    [pins, circles, singleDelta],
  );
  // 점의 구성이 바뀌면(필터를 바꿨을 때) 그 점들이 보이게 옮긴다. 같은 구성에서 다시 그려질 때는 사용자가 옮긴 위치를 건드리지 않는다
  const regionKey = `${region.latitude.toFixed(4)},${region.longitude.toFixed(4)},${region.latitudeDelta.toFixed(4)},${region.longitudeDelta.toFixed(4)}`;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const [latitude, longitude, latitudeDelta, longitudeDelta] = regionKey.split(',').map(Number);
    ref.current?.animateToRegion({ latitude, longitude, latitudeDelta, longitudeDelta }, 250);
  }, [regionKey]);

  const locate = async () => {
    if (locating) return;
    setLocating(true);
    setNote(t('map.locating'));
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setNote(t('m.map.denied'));
        return;
      }
      setShowMe(true);
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      ref.current?.animateToRegion({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 300);
      setNote(t('map.located'));
    } catch {
      setNote(t('m.map.denied'));
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={style}>
      <View style={[styles.box, { height }]}>
        <MapView
          ref={ref}
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          accessibilityLabel={ariaLabel}
          showsUserLocation={showMe}
          showsMyLocationButton={false}
          showsCompass={false}
          showsPointsOfInterests={false}
          pitchEnabled={false}
          rotateEnabled={false}
          toolbarEnabled={false}
          userInterfaceStyle="light"
        >
          {circles.map((c) => (
            <Circle key={c.id} center={{ latitude: c.lat, longitude: c.lng }} radius={c.radiusM} strokeColor={c.color} strokeWidth={1} fillColor={hexAlpha(c.color, 0.55)} />
          ))}
          {path && path.length > 1 ? (
            <Polyline coordinates={path.map((p) => ({ latitude: p.lat, longitude: p.lng }))} strokeColor={colors.night700} strokeWidth={3} lineCap="round" />
          ) : null}
          {pins.map((p) => (
            <Marker
              key={`${p.id}:${p.tone ?? 'event'}:${p.selected ? 1 : 0}:${p.label ?? ''}`}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              title={p.onPress ? undefined : p.title}
              description={p.onPress ? undefined : p.description}
              accessibilityLabel={p.description ? `${p.title}, ${p.description}` : p.title}
              onPress={p.onPress}
              zIndex={p.selected ? 3 : p.tone === 'recommend' ? 2 : 1}
            >
              <View style={styles.pinHit}>
                <View style={[styles.pin, p.tone === 'recommend' && styles.pinRecommend, p.tone === 'outside' && styles.pinOutside, p.label != null && styles.pinNumber, p.selected && styles.pinSelected]}>
                  {p.label != null ? (
                    // 지도 위의 핀은 크기가 고정이라 큰 글씨 설정을 따르지 않는다
                    <Text fixed weight="heavy" tabular style={styles.pinLabel}>
                      {p.label}
                    </Text>
                  ) : (
                    <View style={[styles.pinCore, p.tone === 'recommend' && styles.pinCoreRecommend, p.tone === 'outside' && styles.pinCoreOutside]} />
                  )}
                </View>
              </View>
            </Marker>
          ))}
        </MapView>

        {showLocate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('map.mePrivacy')}
            onPress={() => void locate()}
            style={({ pressed }) => [styles.locate, pressed && styles.pressed]}
          >
            <Day>
              <Icon name="pin" size={18} color="ink800" />
              <Text fixed weight="semibold" color="ink800" style={styles.locateText}>
                {t('map.me')}
              </Text>
            </Day>
          </Pressable>
        ) : null}
      </View>
      {note ? (
        <Text variant="caption" color="ink600" style={styles.note} accessibilityLiveRegion="polite">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.night100 },
  // 핀을 누르는 영역은 44 이상으로 잡는다
  pinHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pin: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.night900,
    borderWidth: 2.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 1px 4px rgba(30, 33, 87, 0.35)',
  },
  pinRecommend: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lamp400, borderColor: colors.night900, borderWidth: 2.5 },
  pinNumber: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.lamp400, borderColor: colors.night900, borderWidth: 1.5 },
  pinOutside: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.surface, borderColor: colors.night700, borderWidth: 2 },
  pinCoreOutside: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.night700 },
  pinSelected: { transform: [{ scale: 1.25 }] },
  pinCore: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.lamp400 },
  pinCoreRecommend: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: colors.night900 },
  pinLabel: { fontSize: 12, lineHeight: 15 },
  locate: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    boxShadow: shadow.float,
  },
  locateText: { fontSize: 14, lineHeight: 18 },
  pressed: { opacity: 0.7 },
  note: { marginTop: 6 },
});
