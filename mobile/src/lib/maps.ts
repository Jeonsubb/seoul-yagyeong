// 길 찾기: 기기의 지도 앱을 연다(iOS는 Apple 지도, Android는 geo: 주소를 받는 앱). 열 수 없으면 false.
import { Linking, Platform } from 'react-native';

export async function openDirections(lat: number, lng: number, name: string): Promise<boolean> {
  const q = encodeURIComponent(name);
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${lat},${lng}&q=${q}` : `geo:0,0?q=${lat},${lng}(${q})`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** 좌표를 모를 때(셀러의 일정 등): 장소 이름으로 지도 앱에서 찾는다 */
export async function openMapSearch(query: string): Promise<boolean> {
  const q = encodeURIComponent(query);
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?q=${q}` : `geo:0,0?q=${q}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
