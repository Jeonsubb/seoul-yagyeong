// 화면 위의 조작 계층: 상단 바와 탭 바.
// - 상단 바는 배경 없이 흰 바탕 위에 바로 놓는다(본문 좌우 여백에 글자를 맞춘다). 본문이 그 아래로 지나가면
//   Screen의 위쪽 흰 띠가 가려 준다. 떠 있는 알약으로 두면 본문 위에 층이 하나 더 있는 것처럼 보여서 뺐다.
// - 탭 바는 화면 가장자리에서 떨어져 떠 있는 유리 알약이다(GlassBar).
// 바의 글자는 큰 글씨 설정을 따르지 않는다(바가 화면 폭을 넘지 않게).
import { useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGoHome, useRoleHome } from '@/auth/roles';
import { useT } from '@/i18n';
import { colors, layout, radius } from '@/theme';
import { GlassBar } from './GlassBar';
import { Icon, type IconName } from './Icon';
import { Day, NightContext, useNight, useNightTheme } from './Night';
import { Text } from './Text';
import { Yachi } from './Yachi';

/**
 * 탭 바가 차지하는 높이(탭 화면 안에서만 0보다 크다). Screen이 이 값만큼 아래 여백을 둔다.
 * 탭 밖의 화면(로그인, 상세, 작성 화면)에서는 탭 바가 보이지 않으므로 0이다.
 */
const TabBarSpaceContext = createContext(0);
export const TabBarSpaceProvider = TabBarSpaceContext.Provider;
export function useTabBarSpace(): number {
  return useContext(TabBarSpaceContext);
}

/** 탭 바 아래쪽 위치: 홈 표시 막대가 있는 기기에서는 그 영역에 조금 걸치게 놓는다 */
export function tabBarBottom(insetBottom: number): number {
  return Math.max(insetBottom - 12, layout.barInset);
}
/** 탭 화면이 아래에 비워야 하는 높이(안전 영역 제외) */
export const TAB_BAR_SPACE = layout.tabBarHeight + layout.barInset;

/** 상단 바가 놓이는 위치. 안전 영역이 없는 곳(시트 안)에서는 위에서 12 띄운다 */
export function topBarTop(insetTop: number): number {
  return insetTop > 0 ? insetTop + 2 : layout.barInset;
}

// ── 상단 바 ──

export interface TopBarProps {
  /** 돌아갈 화면의 이름. 주면 브랜드 대신 뒤로 가기 알약을 보여 준다 */
  backLabel?: string;
  /** 오른쪽에 놓을 요소. 비우면 탭 화면에서는 맞춤 설정 버튼이 놓인다 */
  right?: ReactNode;
  /** 왼쪽의 브랜드 글자 대신 놓을 요소(시민 첫 화면의 동네 고르기) */
  left?: ReactNode;
}

export function TopBar({ backLabel, right, left }: TopBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const t = useT();
  // 브랜드는 지금 역할의 첫 탭으로(시민은 오늘 밤, 셀러·호스트는 홈), 뒤로 갈 곳이 없으면(앱 링크로 연 화면) 그 역할의 첫 탭으로 간다
  const home = useRoleHome();
  const goHome = useGoHome();
  const isBack = backLabel !== undefined;
  const night = useNight();

  return (
    <View pointerEvents="box-none" style={[styles.topWrap, { top: topBarTop(insets.top) }]}>
      <View style={styles.topBar}>
        {isBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel || t('m.common.back')}
            hitSlop={6}
            onPress={() => (router.canGoBack() ? router.back() : goHome())}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Icon name="back" size={20} strokeWidth={2.4} color="ink800" />
            <Text fixed variant="body" weight="semibold" color="ink800" numberOfLines={1}>
              {backLabel || t('m.common.back')}
            </Text>
          </Pressable>
        ) : left ? (
          left
        ) : (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('chrome.homeAria')}
            onPress={() => router.navigate(home)}
            style={({ pressed }) => [styles.brand, pressed && styles.pressed]}
          >
            {/* 브랜드 글자 대신 야치. 밤에는 초롱을 더 밝게 켠다 */}
            <Yachi size={50} glow={night ? 3 : 1} />
          </Pressable>
        )}
        <View style={styles.topRight}>
          {right !== undefined ? (
            right
          ) : isBack ? null : (
            <BarButton icon="settings" label={t('prefs.title')} onPress={() => router.push('/settings')} />
          )}
        </View>
      </View>
    </View>
  );
}

/** 상단 바 안의 둥근 아이콘 버튼(터치 영역 44) */
export function BarButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}>
      <Icon name={icon} size={22} color="ink800" />
    </Pressable>
  );
}

// ── 탭 바 ──

/**
 * 하단 탭 바. 고른 탭은 아이콘 뒤에 노란 알약이 깔린다. 역할별 탭 묶음(components/RoleTabs.tsx)이 Tabs의 tabBar로 넘긴다.
 * 탭의 아이콘·배지·읽는 이름은 각 탭의 options(tabBarIcon, tabBarBadge, tabBarAccessibilityLabel)에서 온다.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const night = useNightTheme();
  return (
    <NightContext.Provider value={night}>
    <View pointerEvents="box-none" style={[styles.tabWrap, { bottom: tabBarBottom(insets.bottom) }]}>
      <GlassBar radius={layout.tabBarHeight / 2} style={styles.tabBar} dark={night}>
        <View accessibilityRole="tablist" accessibilityLabel={t('nav.aria')} style={styles.tabRow}>
          {state.routes.map((route, index) => {
            const focused = index === state.index;
            const options = descriptors[route.key]?.options;
            const label = options?.title ?? route.name;
            const badge = options?.tabBarBadge;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={styles.tabItem}
              >
                <View style={[styles.tabPill, focused && styles.tabPillOn]}>
                  {/* 고른 탭의 아이콘은 노란 알약 위라서 밤 화면에서도 남색으로 그린다 */}
                  {focused ? (
                    <Day>{options?.tabBarIcon?.({ focused, color: colors.ink900, size: 20 }) ?? <Icon name="list" size={20} strokeWidth={2.2} color="ink900" />}</Day>
                  ) : (
                    (options?.tabBarIcon?.({ focused, color: colors.ink700, size: 20 }) ?? <Icon name="list" size={20} strokeWidth={1.8} color="ink700" />)
                  )}
                  {badge !== undefined ? (
                    <View style={styles.badge}>
                      <Text fixed variant="caption" weight="bold" color="surface" tabular style={styles.badgeText}>
                        {typeof badge === 'number' && badge > 99 ? '99+' : badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  fixed
                  weight={focused ? 'semibold' : 'medium'}
                  color={focused ? 'ink900' : 'ink700'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={styles.tabLabel}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassBar>
    </View>
    </NightContext.Provider>
  );
}

/** 탭 아이콘. 고른 탭은 선이 굵고 진하다. RoleTabs가 각 탭의 tabBarIcon으로 쓴다 */
export function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  return <Icon name={name} size={20} strokeWidth={focused ? 2.2 : 1.8} color={focused ? 'ink900' : 'ink700'} />;
}

const styles = StyleSheet.create({
  // 본문 최대 폭(태블릿)에 맞춰 가운데에 두고, 글자는 본문 좌우 여백(20)에 맞춘다. 오른쪽 아이콘 버튼은 터치 영역(44)의 여백만큼 바깥으로 낸다
  topWrap: { position: 'absolute', left: 0, right: 0, zIndex: 20, alignItems: 'center' },
  topBar: { width: '100%', maxWidth: layout.maxWidth, height: layout.topBarHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: layout.gutter, paddingRight: layout.gutter - 11 },
  brand: { height: 52, flexDirection: 'row', alignItems: 'center' },
  back: { minHeight: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 12, marginLeft: -6 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  barButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  pressed: { opacity: 0.6 },

  tabWrap: { position: 'absolute', left: layout.barInset, right: layout.barInset },
  tabBar: { height: layout.tabBarHeight },
  tabRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  tabItem: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabPill: { width: 48, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  tabPillOn: { backgroundColor: colors.lamp400 },
  tabLabel: { fontSize: 11, lineHeight: 14 },
  // 안 읽은 수: 알약의 오른쪽 위에 남색 동그라미로 띄운다(유리 위에서도 읽히게 흰 테두리를 두른다)
  badge: {
    position: 'absolute',
    top: -5,
    right: 2,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.surface,
    backgroundColor: colors.night900,
    paddingHorizontal: 3,
  },
  badgeText: { fontSize: 10, lineHeight: 12 },
});
