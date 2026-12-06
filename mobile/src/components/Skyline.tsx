// 서울의 밤 풍경 일러스트(웹의 src/components/seoul/Skyline.tsx를 react-native-svg로 옮겼다).
// 남산과 탑, 기와지붕, 빌딩 숲, 한강과 다리를 단순한 실루엣으로 그린다. 서울시의 로고·슬로건·캐릭터는 쓰지 않는다.
// 해는 2026년 서울색 "모닝옐로우"(#FE9C00)다. 장식이므로 화면 낭독기에는 읽히지 않는다.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Yachi, type YachiExpression, type YachiGlow } from './Yachi';
import { colors } from '@/theme';

const NIGHT = '#262A63';
const FAR = '#9AA0DA';
const LAMP = colors.lamp400;
const MORNING = colors.morning;

/** 창문: 건물 위에 작은 불빛을 격자로 찍는다 */
function windows(x: number, y: number, cols: number, rows: number, lit: number[]): string {
  let d = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (lit.includes(r * cols + c)) d += `M${x + c * 6} ${y + r * 8}h3v4h-3z`;
  return d;
}

const WINDOWS =
  windows(92, 68, 3, 3, [0, 2, 4, 7]) +
  windows(118, 80, 2, 2, [1, 2]) +
  windows(326, 76, 3, 2, [0, 4, 5]) +
  windows(350, 64, 3, 4, [1, 3, 6, 8, 11]) +
  'M306.5 62h3v4h-3zM306.5 78h3v4h-3z';

export interface SkylineProps {
  /** hero: 첫 화면의 색이 있는 그림. footer: 화면 끝에 까는 옅은 실루엣 */
  variant?: 'hero' | 'footer';
  height?: number;
  /** footer의 실루엣 색 */
  color?: string;
  /** 밤 테마: 해 대신 달, 더 어두운 실루엣 */
  night?: boolean;
  /** 주면 야치를 풍경 속 왼쪽 빌딩 지붕 위에 앉힌다 */
  perch?: { expression: YachiExpression; glow: YachiGlow };
}

/** 야치가 앉는 자리: 왼쪽 빌딩(가로 88~110) 지붕(세로 62)의 가운데. 야치 그림(120×120)에서 발은 (51.7, 95.7)쯤이다 */
const PERCH = { x: 99, y: 62, size: 72, footX: 51.7, footY: 95.7 };

export function Skyline({ variant = 'hero', height = 120, color = colors.ink200, perch, night = false }: SkylineProps) {
  const hero = variant === 'hero';
  const near = hero ? (night ? '#0D0F2B' : NIGHT) : color;
  const o = hero ? 1 : 0.5;
  // 풍경은 높이를 맞추고 좌우를 자르므로(slice), 폭을 재서 풍경 좌표를 화면 좌표로 옮긴다
  const [width, setWidth] = useState(0);
  const s = Math.max(width / 390, height / 120);
  const ox = (width - 390 * s) / 2;
  const oy = height - 120 * s;
  const size = PERCH.size * s;
  const art = (
    <Svg
      width="100%"
      height={height}
      viewBox="0 0 390 120"
      preserveAspectRatio="xMidYMax slice"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {hero ? (
        <>
          {/* 해: 지평선에 걸린 모닝옐로우 */}
          {night ? (
            <>
              <Circle cx={300} cy={30} r={22} fill="#FFE58A" opacity={0.15} />
              <Circle cx={300} cy={30} r={11} fill="#FFE58A" />
            </>
          ) : (
            <>
              <Circle cx={286} cy={78} r={46} fill={MORNING} opacity={0.16} />
              <Circle cx={286} cy={78} r={30} fill={MORNING} opacity={0.9} />
            </>
          )}
          {/* 먼 빌딩 */}
          <Path
            fill={night ? '#3B3F86' : FAR}
            opacity={night ? 0.6 : 0.55}
            d="M0 92h14V70h12v22h10V60h16v32h12V76h10v16h18V64h14v28h16V72h12v20h20V58h14v34h14V74h12v18h22V66h14v26h16V78h12v14h24V62h16v30h14V80h10v12h20V120H0z"
          />
        </>
      ) : null}
      {/* 남산과 탑 */}
      <Path fill={near} opacity={o} d="M150 100c22-34 44-46 66-46s48 14 74 46z" />
      <Path fill={near} opacity={o} d="M214.5 54V26h3v28zM211 30h10v9h-10zM212.5 22h7l-1.5 4h-4zM215.3 8h1.4v14h-1.4z" />
      {/* 기와지붕 */}
      <Path fill={near} opacity={o} d="M8 84c8 0 14-3 18-8h36c4 5 10 8 18 8v3H8zM20 87h48v13H20zM36 70h16l4 6H32z" />
      {/* 가까운 빌딩 */}
      <Path fill={near} opacity={o} d="M88 100V62h22v38zM114 100V74h18v26zM300 100V52l8-34 8 34v48zM322 100V70h20v30zM346 100V58h24v42zM374 100V78h16v22z" />
      {hero ? <Path fill={LAMP} d={WINDOWS} /> : null}
      {/* 강변 */}
      <Path fill="none" stroke={near} strokeWidth={2.2} opacity={o} d="M0 100h390" />
      {hero ? (
        <>
          {/* 한강과 다리, 물에 비친 불빛 */}
          <Path fill={night ? '#1A1D4A' : '#C7CFFC'} opacity={night ? 1 : 0.7} d="M0 101h390v19H0z" />
          <Path
            fill="none"
            stroke={night ? '#6A70A8' : NIGHT}
            strokeWidth={1.6}
            opacity={0.55}
            d="M20 111h130M20 111v9M46 111v9M72 111v9M98 111v9M124 111v9M150 111v9M20 111a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0"
          />
          <Path stroke={MORNING} strokeWidth={2} strokeLinecap="round" opacity={0.7} d="M270 106h32M278 111h18M284 116h8" />
          <Path stroke={LAMP} strokeWidth={1.6} strokeLinecap="round" opacity={0.9} d="M176 107h10M200 112h8M352 107h12M330 112h6" />
        </>
      ) : null}
    </Svg>
  );
  if (!perch) return art;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {art}
      {width ? (
        <Yachi
          expression={perch.expression}
          glow={perch.glow}
          size={size}
          style={{ position: 'absolute', left: ox + (PERCH.x - (PERCH.footX * PERCH.size) / 120) * s, top: oy + (PERCH.y - (PERCH.footY * PERCH.size) / 120) * s }}
        />
      ) : null}
    </View>
  );
}
