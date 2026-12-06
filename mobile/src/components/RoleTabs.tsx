// 한 역할의 탭 묶음. src/app/(citizen|seller|host)/_layout.tsx가 탭 목록만 넘겨서 쓴다.
// 탭 바는 화면 위에 떠 있는 유리 알약이다(chrome.tsx의 TabBar). 화면은 그 아래까지 이어지고,
// Screen이 탭 바 높이만큼 아래 여백을 잡는다(TabBarSpaceProvider).
//
//   <RoleTabs tabs={[{ name: 'index', title: t('nav.tonight'), icon: 'moon' }, …]} />
//
// name은 그 묶음 폴더 안의 파일 이름이다(index.tsx → 'index'). 목록의 순서가 탭의 순서이고, 첫 탭이 그 역할의 첫 화면이다.
import { Tabs } from 'expo-router/js-tabs';
import { colors } from '@/theme';
import { TAB_BAR_SPACE, TabBar, TabBarSpaceProvider, TabIcon } from './chrome';
import type { IconName } from './Icon';
import { NIGHT, useNightTheme } from './Night';

export interface RoleTab {
  /** 묶음 폴더 안의 파일 이름 */
  name: string;
  /** 탭 바에 적는 이름 */
  title: string;
  icon: IconName;
  /** 아이콘 위의 숫자(안 읽은 알림 수 등). 0이거나 비우면 보이지 않는다 */
  badge?: number;
  /** 화면 낭독기가 읽는 이름. 배지가 있을 때 "알림, 안 읽은 알림 3개"처럼 준다 */
  accessibilityLabel?: string;
}

export function RoleTabs({ tabs }: { tabs: RoleTab[] }) {
  const night = useNightTheme();
  return (
    <TabBarSpaceProvider value={TAB_BAR_SPACE}>
      {/* detachInactiveScreens={false}: 로그인·로그아웃으로 탭 묶음이 바뀔 때 새 묶음의 첫 탭 화면이 가끔 그려지지 않는다(탭 바만 보이고,
          다른 탭을 눌러야 나온다). 탭 화면을 react-native-screens의 화면으로 떼었다 붙이지 않고 보통의 View로 두면 생기지 않는다.
          역할마다 탭이 4~5개뿐이라 한 번 연 탭을 붙여 두어도 부담이 작다 */}
      <Tabs
        detachInactiveScreens={false}
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: night ? NIGHT.paper : colors.paper } }}
      >
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ focused }) => <TabIcon name={tab.icon} focused={focused} />,
              tabBarBadge: tab.badge ? tab.badge : undefined,
              tabBarAccessibilityLabel: tab.accessibilityLabel,
            }}
          />
        ))}
      </Tabs>
    </TabBarSpaceProvider>
  );
}
