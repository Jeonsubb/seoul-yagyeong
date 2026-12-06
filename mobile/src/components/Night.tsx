// 밤 테마: 저녁 6시부터 새벽 6시까지 앱 전체(화면 틀, 탭 바, 상태 표시줄)가 밤하늘 남색으로 바뀐다.
// 색 이름의 값을 바꾸지 않고, 밤 화면 안(NightContext가 참인 곳)에서만 글자·아이콘·면의 색을 바꿔 그린다.
// 화면 틀(Screen)이 NightContext를 켠다. 아직 밤 색을 맞추지 못한 화면은 <Screen night={false}>로 밝게 둔다.
// 노란 면처럼 밝은 바탕 위의 글자는 <Day>로 감싸 원래의 남색 글자로 둔다.
import { kstParts } from '@shared/time';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ColorName } from '@/theme';

export const NightContext = createContext(false);
export const useNight = (): boolean => useContext(NightContext);

/** 밤 화면 안에서 이 안쪽만 낮 화면의 색으로 그린다(노란 버튼, 흰 배지 위의 글자) */
export function Day({ children }: { children: ReactNode }) {
  return <NightContext.Provider value={false}>{children}</NightContext.Provider>;
}

/** 밤 화면의 글자·아이콘 색. 표에 없는 색 이름은 그대로 쓴다 */
export const NIGHT_INK: Partial<Record<ColorName, string>> = {
  ink900: '#FFFFFF',
  ink800: '#E6E8FA',
  ink700: '#C7CFFC',
  ink600: '#AEB4E6',
  ink500: '#9197CC',
  ink300: '#6A70A8',
  ink200: '#33376B',
  night700: '#B9C2FF',
  night900: '#FFFFFF',
  lamp700: '#FFD23F',
  accent: '#FFD23F',
  mint600: '#8FDCB8',
  danger: '#FF9D8A',
};

/** 밤 화면의 면과 선 */
export const NIGHT = {
  paper: '#0F1130',
  surface: '#1A1D4A',
  /** 카드 안의 한 단계 밝은 면(고른 조각, 입력 칸) */
  raised: '#2A2E66',
  fill: 'rgba(255, 255, 255, 0.1)',
  line: 'rgba(255, 255, 255, 0.14)',
} as const;

/** 지금이 밤 테마 시간(KST 18시~다음 날 6시)인가 */
export function isNightTheme(d: Date): boolean {
  const h = kstParts(d).hour;
  return h >= 18 || h < 6;
}

/** 지금이 밤 테마 시간인지. 1분마다 다시 본다(화면 틀, 탭 바, 상태 표시줄이 함께 쓴다) */
export function useNightTheme(): boolean {
  const [night, setNight] = useState(() => isNightTheme(new Date()));
  useEffect(() => {
    const id = setInterval(() => setNight(isNightTheme(new Date())), 60_000);
    return () => clearInterval(id);
  }, []);
  return night;
}
