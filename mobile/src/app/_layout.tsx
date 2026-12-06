// 앱의 뿌리. 기기 저장소를 읽고(언어, 맞춤 설정, 찜, 도장) 로그인 상태를 되살릴 때까지 스플래시 화면을 보여 준다.
//
// 역할마다 앱이 따로 있다(auth/roles.ts). 이 Stack의 맨 아래에는 지금 역할의 탭 묶음 하나만 열린다.
//   (citizen) 시민: 오늘 밤 / 도장판 / 찜 / 더보기
//   (seller)  셀러: 홈 / 자리 찾기 / 입지 점수 / 알림 / 내 정보
//   (host)    호스트: 홈 / 내 거점 / 입지 점수 / 알림 / 내 정보
//   (ops)     운영자·공간 제공자: 탭 없이 "운영 웹에서 해요" 화면 하나
// 고르는 방법은 Expo Router의 Stack.Protected다. guard가 거짓인 묶음은 열 수 없고, 그 묶음이 화면에 있거나 그 묶음으로
// 가려 하면 redirectTo(지금 역할의 첫 화면)로 바뀐다. 그래서 로그인하면 시민 묶음이 닫히고 그 역할의 묶음으로,
// 로그아웃하면 시민 묶음으로 돌아온다. 네 묶음 중 열린 것은 언제나 하나다.
//
// 상세·작성 화면(콘텐츠, 거점, 방문 확인, QR, 슬롯, 관리 화면, 로그인, 설정 등)은 탭 밖의 화면으로 이 Stack에 쌓인다.
// 어느 역할이든 지금 탭 위에 열린다(앱 링크 seoulyagyeong://c/{코드}도 같다). 일하는 화면(manage/**, operator/profile)은
// 로그인하지 않았으면 로그인 화면으로 보낸다.
import { QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { NIGHT, useNightTheme } from '@/components';
import { useEffect, useState } from 'react';
import { queryClient } from '@/api/query';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { appRoleOf, ROLE_HOME, roleOfSegment } from '@/auth/roles';
import { hydrateDeviceStores } from '@/stores';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// 탭 밖의 화면이 첫 화면으로 열릴 때(앱 링크) 그 아래에 시민 탭이 깔리게 한다(뒤로 가면 탭으로 돌아온다).
// 로그인한 역할에서는 시민 탭이 닫혀 있어 빠지고, 뒤로 갈 곳이 없으면 상단 바가 그 역할의 탭으로 보낸다(components/chrome.tsx).
// 앱 밖의 링크로 여는 동작은 시뮬레이터에서 아직 확인하지 못했다(mobile/README.md의 "아직 안 된 것")
export const unstable_settings = { anchor: '(citizen)' };

// 밝은 테마만 쓴다. 내비게이션이 그리는 바탕도 흰색으로 맞춘다
const navTheme = {
  ...DefaultTheme,
  dark: false,
  colors: { ...DefaultTheme.colors, background: colors.paper, card: colors.paper, text: colors.ink900, border: 'transparent', primary: colors.night900 },
};

export default function RootLayout() {
  const [storesReady, setStoresReady] = useState(false);

  useEffect(() => {
    hydrateDeviceStores().finally(() => setStoresReady(true));
  }, []);

  // 내비게이터는 첫 렌더부터 그린다(Expo Router는 루트 레이아웃이 처음부터 내비게이터를 그리기를 요구한다).
  // 준비되기 전의 화면은 스플래시 화면에 가려져 보이지 않는다.
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={navTheme}>
          <NightStatusBar />
          <SplashGate storesReady={storesReady} />
          <RootStack />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

/** 상태 표시줄 글자: 밤 테마 시간에는 흰색 */
function NightStatusBar() {
  const night = useNightTheme();
  return <StatusBar style={night ? 'light' : 'dark'} />;
}

function RootStack() {
  const night = useNightTheme();
  const { user, status } = useAuth();
  // 로그인 상태를 되살리는 동안(status 'loading')에는 시민으로 둔다. 스플래시 화면이 가리고 있다
  const role = appRoleOf(user);
  const home = ROLE_HOME[role];

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: night ? NIGHT.paper : colors.paper } }}>
      <Stack.Protected guard={role === 'citizen'} redirectTo={home}>
        <Stack.Screen name="(citizen)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'seller'} redirectTo={home}>
        <Stack.Screen name="(seller)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'host'} redirectTo={home}>
        <Stack.Screen name="(host)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'ops'} redirectTo={home}>
        <Stack.Screen name="(ops)/index" />
      </Stack.Protected>

      {/* 일하는 화면. 되살리는 중에는 열어 두고(화면이 기다린다), 로그인하지 않았으면 로그인으로 보낸다. 권한은 서버가 확인한다 */}
      <Stack.Protected guard={status !== 'signedOut'} redirectTo="/login">
        <Stack.Screen name="manage/places/new" />
        <Stack.Screen name="manage/places/[id]" />
        <Stack.Screen name="manage/places/[id]/edit" />
        <Stack.Screen name="manage/places/[id]/report" />
        <Stack.Screen name="manage/places/[id]/slots/new" />
        <Stack.Screen name="manage/slots/[id]" />
        <Stack.Screen name="operator/profile" />
      </Stack.Protected>

      <Stack.Screen name="login" />
      <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

/**
 * 기기 저장소를 읽고 로그인 상태를 되살린 뒤에 스플래시 화면을 걷는다.
 * 로그인돼 있으면 처음에 깔린 시민 탭이 그 역할의 탭으로 바뀐 뒤에 걷는다(잘못된 탭이 잠깐 보이지 않게).
 * 바뀌지 않는 일이 생겨도 화면이 막히지 않게 1.5초 뒤에는 걷는다.
 */
function SplashGate({ storesReady }: { storesReady: boolean }) {
  const { user, status } = useAuth();
  const segments = useSegments();
  const loaded = storesReady && status !== 'loading';
  const shown = roleOfSegment(segments[0]);
  // 탭 밖의 화면(앱 링크로 연 방문 확인 등)이면 그 화면이 보이므로 기다리지 않는다
  const settled = shown === null || shown === appRoleOf(user);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => setTimedOut(true), 1500);
    return () => clearTimeout(timer);
  }, [loaded]);

  const ready = loaded && (settled || timedOut);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  return null;
}
