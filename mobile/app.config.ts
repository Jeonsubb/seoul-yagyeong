// app.json을 바탕으로, 빌드할 때만 필요한 값(비밀이 섞인 값)을 환경변수에서 넣는다.
// - GOOGLE_MAPS_ANDROID_API_KEY: Android 빌드에서 지도(react-native-maps의 Google 지도)를 쓰려면 필요하다.
//   iOS는 Apple 지도를 써서 키가 필요 없다. Expo Go에서는 키 없이도 지도가 보인다.
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(mapsKey ? { config: { ...config.android?.config, googleMaps: { apiKey: mapsKey } } } : {}),
    },
  };
};
