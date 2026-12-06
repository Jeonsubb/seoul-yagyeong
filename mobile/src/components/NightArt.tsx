// 콘텐츠 유형별 밤 풍경 그림(직접 그린 그림). 사진이 없는 콘텐츠 카드의 썸네일과 상세 화면 위쪽에 깐다.
// 실제 현장 사진처럼 보이지 않게 단순한 도형과 앱의 색(남색, 등불 노랑, 모닝옐로우)만 쓴다.
// 장식이라 화면 낭독기에는 읽히지 않는다. 뜻은 옆의 제목과 유형 글자가 전한다.
// 그림은 240×160 비율이고, 감싼 틀을 꽉 채우도록 잘라 낸다(preserveAspectRatio slice).
import type { ContentTypeKey } from '@shared/domain/content-types';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const NIGHT = '#15173B';
const NIGHT2 = '#1E2157';
const NIGHT3 = '#2B2F6E';
const NIGHT4 = '#343A8C';
const LAMP = '#FFD23F';
const LAMP_SOFT = '#FFE58A';
const MORNING = '#FE9C00';
const MINT = '#8FDCB8';
const CORAL = '#FF8E7A';
const PERI = '#C7CFFC';
const PALE = '#E6E8FA';
const LINE = '#B4B7D6';

function Grads() {
  return (
    <Defs>
      <LinearGradient id="nightA" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={NIGHT3} />
        <Stop offset="1" stopColor={NIGHT} />
      </LinearGradient>
      <LinearGradient id="nightB" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={NIGHT4} />
        <Stop offset="1" stopColor={NIGHT2} />
      </LinearGradient>
      <LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#3B3F94" />
        <Stop offset="0.65" stopColor="#6B4F9A" />
        <Stop offset="1" stopColor="#D9826A" />
      </LinearGradient>
      <RadialGradient id="glowY">
        <Stop offset="0" stopColor={LAMP} stopOpacity={0.9} />
        <Stop offset="1" stopColor={LAMP} stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id="glowO">
        <Stop offset="0" stopColor={MORNING} stopOpacity={0.8} />
        <Stop offset="1" stopColor={MORNING} stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

// 마켓·팝업: 전구 줄과 줄무늬 차양
const goods = (
  <>
    <Rect width="240" height="160" fill="url(#nightB)" />
    <Path d="M-10 26 Q60 56 120 30 T250 30" fill="none" stroke={LAMP_SOFT} strokeOpacity={0.5} strokeWidth={1.5} />
    <G fill="url(#glowY)" opacity={0.7}>
      <Circle cx="46" cy="44" r="14" />
      <Circle cx="104" cy="37" r="14" />
      <Circle cx="166" cy="34" r="14" />
    </G>
    <G fill={LAMP}>
      {[18, 46, 76, 104, 136, 166, 196, 226].map((x, i) => (
        <Circle key={x} cx={x} cy={[35, 44, 46, 37, 30, 34, 34, 30][i]} r="3.5" />
      ))}
    </G>
    <Rect x="44" y="96" width="152" height="64" fill={NIGHT} />
    <Path d="M36 78h168l-8 22H44z" fill="#FFFFFF" />
    <G fill={LAMP}>
      <Path d="M36 78h21l-2 22H44z" />
      <Path d="M78 78h21l-1 22H80z" />
      <Path d="M120 78h21v22h-21z" />
      <Path d="M162 78h21l1 22h-21z" />
    </G>
    <Path d="M44 100q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0" fill="none" stroke="#FFFFFF" strokeWidth={3} />
    <Rect x="62" y="116" width="20" height="26" rx="3" fill={MORNING} />
    <Rect x="90" y="122" width="18" height="20" rx="3" fill={MINT} />
    <Rect x="116" y="112" width="22" height="30" rx="3" fill={PERI} />
    <Rect x="146" y="120" width="20" height="22" rx="3" fill={CORAL} />
    <Rect x="52" y="142" width="136" height="6" rx="2" fill={NIGHT3} />
  </>
);

// 음식: 김이 오르는 그릇과 꼬치
const food = (
  <>
    <Rect width="240" height="160" fill="url(#nightA)" />
    <Circle cx="120" cy="96" r="70" fill="url(#glowO)" opacity={0.6} />
    <G fill="none" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round">
      <Path d="M100 58c-8-10 8-16 0-26" />
      <Path d="M120 54c-8-10 8-16 0-26" />
      <Path d="M140 58c-8-10 8-16 0-26" />
    </G>
    <Path d="M64 92h112c0 30-25 46-56 46s-56-16-56-46z" fill="#FFFFFF" />
    <Path d="M64 92h112" stroke={LAMP} strokeWidth={6} strokeLinecap="round" />
    <Path d="M78 104h84" stroke={MORNING} strokeWidth={4} strokeLinecap="round" opacity={0.7} />
    <G stroke={LINE} strokeWidth={3} strokeLinecap="round">
      <Path d="M176 40l30 88" />
      <Path d="M190 36l30 88" />
    </G>
    <Circle cx="182" cy="58" r="7" fill={MORNING} />
    <Circle cx="188" cy="76" r="7" fill={MORNING} />
    <Circle cx="198" cy="54" r="7" fill={CORAL} />
    <Circle cx="204" cy="72" r="7" fill={CORAL} />
  </>
);

// 클래스: 향초와 작업대
const klass = (
  <>
    <Rect width="240" height="160" fill="url(#dusk)" />
    <Circle cx="120" cy="66" r="56" fill="url(#glowY)" />
    <Rect x="0" y="122" width="240" height="38" fill={NIGHT2} />
    <Path d="M120 44c-9 12-8 22 0 26c8-4 9-14 0-26z" fill={LAMP} />
    <Path d="M120 54c-4 6-3 10 0 12c3-2 4-6 0-12z" fill="#FFFFFF" />
    <Rect x="100" y="70" width="40" height="54" rx="8" fill="#FFFFFF" />
    <Rect x="100" y="84" width="40" height="10" fill={LAMP_SOFT} />
    <Rect x="58" y="96" width="28" height="28" rx="6" fill={PERI} />
    <Rect x="62" y="90" width="20" height="8" rx="2" fill={PALE} />
    <Rect x="156" y="88" width="26" height="36" rx="13" fill={MINT} />
  </>
);

// 체험: 펼친 카드와 별
const experience = (
  <>
    <Rect width="240" height="160" fill="url(#nightB)" />
    <G fill="#FFFFFF" opacity={0.7}>
      <Circle cx="30" cy="26" r="1.6" />
      <Circle cx="210" cy="20" r="1.6" />
      <Circle cx="190" cy="60" r="1.2" />
      <Circle cx="44" cy="70" r="1.2" />
      <Circle cx="160" cy="14" r="1.2" />
    </G>
    <Circle cx="120" cy="82" r="64" fill="url(#glowY)" opacity={0.55} />
    <G rotation={-18} origin="120, 140">
      <Rect x="98" y="46" width="48" height="76" rx="7" fill="#FFFFFF" />
      <Rect x="104" y="52" width="36" height="64" rx="4" fill="none" stroke={NIGHT4} strokeWidth={2} />
    </G>
    <G rotation={16} origin="120, 140">
      <Rect x="98" y="46" width="48" height="76" rx="7" fill="#FFFFFF" />
      <Rect x="104" y="52" width="36" height="64" rx="4" fill="none" stroke={NIGHT4} strokeWidth={2} />
    </G>
    <Rect x="96" y="40" width="48" height="76" rx="7" fill={LAMP} />
    <Path d="M120 62l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill={NIGHT2} />
  </>
);

// 투어·모임: 골목길과 등불, 위치 핀
const tour = (
  <>
    <Rect width="240" height="160" fill="url(#nightA)" />
    <Path d="M0 160L70 70h20L60 160z" fill={NIGHT3} />
    <Path d="M240 160L170 70h-20l30 90z" fill={NIGHT3} />
    <Path d="M60 160L90 70h60l30 90z" fill={NIGHT4} />
    <Path d="M120 160V70" fill="none" stroke={LAMP} strokeWidth={2} strokeDasharray="6 8" opacity={0.8} />
    <G fill="url(#glowY)">
      <Circle cx="52" cy="58" r="20" />
      <Circle cx="190" cy="58" r="20" />
      <Circle cx="84" cy="74" r="12" />
      <Circle cx="158" cy="74" r="12" />
    </G>
    <G fill={LAMP}>
      <Rect x="48" y="52" width="8" height="12" rx="3" />
      <Rect x="186" y="52" width="8" height="12" rx="3" />
      <Rect x="81" y="70" width="6" height="8" rx="2" />
      <Rect x="155" y="70" width="6" height="8" rx="2" />
    </G>
    <Path d="M120 20a14 14 0 0 1 14 14c0 11-14 24-14 24s-14-13-14-24a14 14 0 0 1 14-14z" fill={MORNING} />
    <Circle cx="120" cy="34" r="5" fill="#FFFFFF" />
  </>
);

// 공연: 마이크와 조명, 음표
const performance = (
  <>
    <Rect width="240" height="160" fill="url(#nightA)" />
    <Path d="M120 0L70 160h100z" fill={LAMP} opacity={0.18} />
    <Ellipse cx="120" cy="148" rx="60" ry="10" fill={LAMP} opacity={0.35} />
    <Rect x="108" y="40" width="24" height="44" rx="12" fill="#FFFFFF" />
    <Path d="M108 58h24" stroke={LINE} strokeWidth={2} />
    <Path d="M100 74a20 20 0 0 0 40 0" fill="none" stroke="#FFFFFF" strokeWidth={4} />
    <Path d="M120 94v44M104 140h32" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
    <Path d="M54 52v26a7 7 0 1 1-3-6V58l18-4v20a7 7 0 1 1-3-6V56z" fill={LAMP} />
    <Path d="M180 40v22a6 6 0 1 1-3-5V40z" fill={CORAL} />
  </>
);

// 전시: 벽의 액자 두 점과 조명
const exhibition = (
  <>
    <Rect width="240" height="160" fill={PALE} />
    <Rect x="0" y="126" width="240" height="34" fill={PERI} />
    <G fill={LAMP} opacity={0.35}>
      <Path d="M70 10l-26 60h52z" />
      <Path d="M170 10l-26 60h52z" />
    </G>
    <Rect x="40" y="40" width="60" height="74" rx="4" fill={NIGHT2} />
    <Rect x="46" y="46" width="48" height="62" fill={NIGHT4} />
    <Circle cx="80" cy="62" r="7" fill={LAMP} />
    <Path d="M46 108l18-22 12 12 8-8 10 18z" fill={MINT} />
    <Rect x="140" y="34" width="62" height="80" rx="4" fill={NIGHT2} />
    <Rect x="146" y="40" width="50" height="68" fill={NIGHT3} />
    <Path d="M146 108V80l10-8 10 8 10-12 10 10 10-6v36z" fill={NIGHT2} />
    <G fill={LAMP}>
      <Rect x="152" y="86" width="3" height="4" />
      <Rect x="170" y="82" width="3" height="4" />
      <Rect x="186" y="88" width="3" height="4" />
    </G>
  </>
);

// 야경 명소(서울의 다른 밤): 강 위의 다리 조명과 건물 불빛, 물에 비친 빛
const view = (
  <>
    <Rect width="240" height="160" fill="url(#nightB)" />
    <G fill="#FFFFFF" opacity={0.7}>
      <Circle cx="24" cy="20" r="1.4" />
      <Circle cx="70" cy="34" r="1.1" />
      <Circle cx="200" cy="16" r="1.5" />
      <Circle cx="168" cy="40" r="1.1" />
    </G>
    <Circle cx="190" cy="34" r="11" fill={LAMP_SOFT} />
    <Path d="M0 92h18V70h14v22h12V58h18v34h14V76h16v16h20V64h14v28h18V80h12v12h22V68h16v24h18V74h14v18h14v20H0z" fill={NIGHT} />
    <G fill={LAMP}>
      <Rect x="22" y="76" width="3" height="4" />
      <Rect x="48" y="64" width="3" height="4" />
      <Rect x="54" y="74" width="3" height="4" />
      <Rect x="112" y="70" width="3" height="4" />
      <Rect x="160" y="84" width="3" height="4" />
      <Rect x="178" y="74" width="3" height="4" />
      <Rect x="214" y="80" width="3" height="4" />
    </G>
    <Rect x="0" y="104" width="240" height="56" fill={NIGHT2} />
    <Path d="M0 100h240" stroke={MORNING} strokeWidth={3} />
    <G stroke={LAMP} strokeWidth={2}>
      {[20, 60, 100, 140, 180, 220].map((x) => (
        <Path key={x} d={`M${x} 100v8`} />
      ))}
    </G>
    <G fill={LAMP} opacity={0.55}>
      <Rect x="14" y="116" width="40" height="2.5" rx="1.2" />
      <Rect x="80" y="124" width="56" height="2.5" rx="1.2" />
      <Rect x="160" y="114" width="44" height="2.5" rx="1.2" />
      <Rect x="40" y="138" width="30" height="2.5" rx="1.2" />
      <Rect x="150" y="142" width="50" height="2.5" rx="1.2" />
    </G>
    <G fill={MORNING} opacity={0.6}>
      <Rect x="96" y="132" width="22" height="2.5" rx="1.2" />
      <Rect x="196" y="128" width="20" height="2.5" rx="1.2" />
    </G>
  </>
);

/** 그림 종류: 콘텐츠 유형, 또는 VIEW(야경 명소) */
export type NightArtKind = ContentTypeKey | 'VIEW';

const ART: Record<NightArtKind, ReactNode> = {
  VIEW: view,
  GOODS: goods,
  FOOD: food,
  CLASS: klass,
  EXPERIENCE: experience,
  TOUR: tour,
  PERFORMANCE: performance,
  EXHIBITION: exhibition,
};

/** 그림이 어두운지(위에 흰 글자·흰 버튼을 얹을 수 있는지). 전시만 밝은 벽이다 */
export function isDarkArt(type: NightArtKind): boolean {
  return type !== 'EXHIBITION';
}

export function NightArt({ type, style }: { type: NightArtKind; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: isDarkArt(type) ? NIGHT2 : PALE }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* 그림은 틀 크기에 영향을 주지 않게 띄워 둔다(틀의 크기는 style이 정한다) */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice">
        <Grads />
        {ART[type] ?? goods}
      </Svg>
    </View>
  );
}
