// 화면의 바깥 틀. 모든 화면은 이 컴포넌트로 시작한다.
// - 흰 바탕, 좌우 여백 20, 큰 제목(28/800)과 한두 줄 설명.
// - 떠 있는 상단 바를 그리고, 그 바와 탭 바에 가리지 않게 본문의 위아래 여백을 잡는다(노치, 홈 표시 막대 포함).
// - 본문이 떠 있는 바 아래를 지날 때 화면 위아래 끝에서 흰색으로 옅어진다.
//
//   탭의 첫 화면:      <Screen title={t('nav.slots')}> … </Screen>
//   탭 밖의 화면:      <Screen title="지원하기" backLabel={t('nav.slots')} footer={<Button title="지원하기" />}> … </Screen>
//   시트(모달) 안:     <Screen bar="none" sheet title={t('prefs.title')}> … </Screen>
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { colors, layout } from '@/theme';
import { TopBar, topBarTop, useTabBarSpace, tabBarBottom } from './chrome';
import { NIGHT, NIGHT_INK, NightContext, useNight, useNightTheme } from './Night';
import { Skyline } from './Skyline';
import { Text } from './Text';

export interface ScreenProps {
  /** 큰 제목 */
  title?: string;
  /** 제목 아래 설명. 한두 줄로 제한한다 */
  subtitle?: string;
  /** 제목 줄의 오른쪽에 놓을 요소(예: SampleBadge) */
  titleAccessory?: ReactNode;
  /**
   * 상단 바. 기본은 backLabel이 있으면 'back', 없으면 'brand'.
   * 'none'은 상단 바를 그리지 않는다(시트 안, 화면 전체를 쓰는 지도).
   */
  bar?: 'brand' | 'back' | 'none';
  /** 뒤로 가기 알약에 적을 돌아갈 화면 이름. 주면 뒤로 가기 바가 된다 */
  backLabel?: string;
  /** 상단 바 오른쪽에 놓을 요소. null을 주면 비운다 */
  barRight?: ReactNode;
  /** 상단 바 왼쪽의 브랜드 글자 대신 놓을 요소 */
  barLeft?: ReactNode;
  /**
   * 아래에서 올라오는 시트(Stack의 presentation: 'modal')로 띄우는 화면이면 true. bar는 'none'으로 둔다.
   * iOS의 시트는 화면 위쪽(노치)에서 떨어져 있어서 위 여백을 작게 잡는다. Android에서는 전체 화면이라 상태 표시줄만큼 띄운다.
   */
  sheet?: boolean;
  /** 화면 아래에 붙는 주요 버튼(작업 화면). 스크롤해도 머문다 */
  footer?: ReactNode;
  /** false면 스크롤하지 않는 화면(본문이 남은 높이를 채운다) */
  scroll?: boolean;
  /** 화면 끝에 서울 풍경과 "서울시 공식 서비스가 아니며…" 고지를 넣는다. 기본은 탭의 첫 화면(bar가 brand)에서만 */
  disclaimer?: boolean;
  /** 당겨서 새로 고침 등 ScrollView에 넘길 값 */
  scrollProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * 화면 맨 위를 꽉 채우는 그림(상세 화면의 큰 그림). 주면 본문이 그 아래에서 둥근 시트처럼 겹쳐 올라온다.
   * 상단 바는 그리지 않으므로(bar를 'none'으로 본다) 뒤로 가기 같은 버튼은 overlay로 얹는다.
   */
  hero?: ReactNode;
  /** 밤 화면. 비우면 시간에 따라 정한다(18시~다음 날 6시). 아직 밤 색을 맞추지 못한 화면은 false로 밝게 둔다 */
  night?: boolean;
  /** hero가 본문과 만나는 방식. sheet(기본): 둥근 흰 시트가 겹쳐 올라온다. blend: 시트 없이 본문이 그림 아래쪽에 겹친다(그림이 흰색으로 녹아든다) */
  heroStyle?: 'sheet' | 'blend';
  /** 스크롤과 상관없이 화면 위에 떠 있는 요소(그림 위의 동그란 버튼 등) */
  overlay?: ReactNode;
  children?: ReactNode;
}

/** 떠 있는 바에 가리지 않으려면 본문이 위아래로 비워야 하는 높이. Screen을 쓰지 않는 화면(지도 등)에서 쓴다. */
export function useScreenInsets(bar: 'brand' | 'back' | 'none' = 'brand', sheet = false): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const top =
    bar !== 'none'
      ? topBarTop(insets.top) + layout.topBarHeight + 16
      : sheet && Platform.OS === 'ios'
        ? 28
        : Math.max(insets.top, 20) + (sheet ? 8 : 0);
  const bottom = tabSpace > 0 ? tabBarBottom(insets.bottom) + layout.tabBarHeight + 20 : Math.max(insets.bottom, 16) + 8;
  return { top, bottom };
}

const FOOTER_HEIGHT = layout.controlHeight;

export function Screen({
  title,
  subtitle,
  titleAccessory,
  bar,
  backLabel,
  barRight,
  barLeft,
  sheet = false,
  footer,
  scroll = true,
  disclaimer,
  scrollProps,
  contentStyle,
  hero,
  heroStyle = 'sheet',
  night: nightProp,
  overlay,
  children,
}: ScreenProps) {
  const auto = useNightTheme();
  const night = nightProp ?? auto;
  const kind = hero ? 'none' : (bar ?? (backLabel !== undefined ? 'back' : 'brand'));
  const insets = useSafeAreaInsets();
  const pad = useScreenInsets(kind, sheet);
  const showDisclaimer = disclaimer ?? kind === 'brand';
  const footerBottom = Math.max(insets.bottom, 12);
  const bottomPad = footer ? footerBottom + FOOTER_HEIGHT + 28 : pad.bottom;

  const body = (
    <View style={[styles.inner, hero ? (heroStyle === 'blend' ? styles.blendBody : [styles.sheetBody, night && { backgroundColor: NIGHT.paper }]) : null, contentStyle]}>
      {title ? (
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text variant="title" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {titleAccessory}
          </View>
          {subtitle ? (
            <Text variant="body" color="ink600" style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
      {children}
      {showDisclaimer ? <SiteFooter /> : null}
    </View>
  );

  const bg = night ? NIGHT.paper : colors.paper;
  const clear = night ? 'rgba(15, 17, 48, 0)' : WHITE_0;
  return (
    <NightContext.Provider value={night}>
    <KeyboardAvoidingView style={[styles.root, night && { backgroundColor: bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* 안쪽 틀: 키보드가 올라오면 KeyboardAvoidingView의 아래 여백만큼 이 틀이 줄어든다.
          떠 있는 요소(아래에 붙는 버튼 등)는 이 틀을 기준으로 놓여야 키보드 위로 따라 올라온다.
          (절대 위치는 부모의 안쪽 여백을 따르지 않으므로, 틀 없이 두면 버튼이 키보드 뒤에 남는다) */}
      <View style={styles.fill}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          {...scrollProps}
          contentContainerStyle={[styles.scrollContent, { paddingTop: hero ? 0 : pad.top, paddingBottom: bottomPad }]}
        >
          {hero}
          {body}
        </ScrollView>
      ) : (
        <View style={[styles.fill, { paddingTop: pad.top, paddingBottom: bottomPad }]}>{body}</View>
      )}

      {/* 가장자리 처리: 떠 있는 바 아래로 본문이 지나갈 때 화면 끝에서 흰색으로 옅어진다 */}
      {/* 상단 바 뒤는 흰색으로 꽉 채우고(바에 배경이 없다), 그 아래 16px 동안 옅어진다 */}
      {kind !== 'none' ? <View pointerEvents="none" style={[styles.fadeTop, { height: pad.top + 8, backgroundImage: `linear-gradient(to bottom, ${bg} 0%, ${bg} ${Math.round(((pad.top - 16) / (pad.top + 8)) * 100)}%, ${clear} 100%)` }]} /> : null}
      {pad.bottom > 40 || footer ? <View pointerEvents="none" style={[styles.fadeBottom, { height: bottomPad + 8 }, night && { backgroundImage: `linear-gradient(to top, ${bg} 0%, ${bg} 30%, ${clear} 100%)` }]} /> : null}

      {kind !== 'none' ? <TopBar backLabel={kind === 'back' ? (backLabel ?? '') : undefined} right={barRight} left={barLeft} /> : null}
      {overlay}
      {footer ? (
        <View style={[styles.footer, { bottom: footerBottom }]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      ) : null}
      </View>
    </KeyboardAvoidingView>
    </NightContext.Provider>
  );
}

/** 화면 끝의 서울 풍경 실루엣과 고지. 고지는 어느 언어에서나 빼지 않는다. */
export function SiteFooter() {
  const t = useT();
  const night = useNight();
  return (
    <View style={styles.siteFooter}>
      <Skyline variant="footer" height={56} color={night ? NIGHT_INK.ink200 : undefined} />
      <Text variant="caption" color="ink500" style={styles.disclaimer}>
        <Text variant="caption" color="ink600" weight="semibold">
          {t('footer.disclaimer.strong')}
        </Text>
        {t('footer.disclaimer.rest')}
      </Text>
    </View>
  );
}

const WHITE_0 = 'rgba(255, 255, 255, 0)';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  inner: { flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  header: { marginBottom: 20 },
  // 큰 그림 위로 겹쳐 올라오는 흰 시트
  blendBody: { marginTop: -64 },
  sheetBody: { marginTop: -28, paddingTop: 22, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.paper },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { flexShrink: 1 },
  subtitle: { marginTop: 4 },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundImage: `linear-gradient(to bottom, ${colors.paper} 0%, ${colors.paper} 35%, ${WHITE_0} 100%)`,
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundImage: `linear-gradient(to top, ${colors.paper} 0%, ${colors.paper} 30%, ${WHITE_0} 100%)`,
  },
  footer: { position: 'absolute', left: 0, right: 0, paddingHorizontal: layout.gutter },
  footerInner: { width: '100%', maxWidth: layout.maxWidth - layout.gutter * 2, alignSelf: 'center' },
  siteFooter: { marginTop: 'auto', paddingTop: 40 },
  disclaimer: { marginTop: 10 },
});
