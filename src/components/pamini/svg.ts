// 야치: 서울야경의 길잡이 캐릭터. 서울시의 새인 까치를 바탕으로 완전히 새로 그린 오리지널 SVG다(외부 이미지 없음).
// 이름은 밤 야(夜)와 까치의 치를 합쳤다. 남색 몸에 흰 배, 파란 날개, 노란 부리의 통통한 2등신 까치이고,
// 머리 깃 끝에 작은 등불을 달고 다닌다. 신날수록 등불이 밝아진다.
// "까치가 울면 반가운 손님이 온다"는 말처럼, 밤에 손님을 부르는 길잡이다.
// 문자열을 만드는 순수 함수라서 React 컴포넌트, Leaflet 마커, 아이콘 생성 스크립트가 같은 그림을 쓴다.
// 캐릭터 설정과 사용 규칙은 docs/character.md에 있다.
// (코드 안의 이름 pamini는 처음 캐릭터 "야치" 때의 식별자를 그대로 둔 것이다.)

export type PaminiExpression = 'default' | 'excited' | 'guide' | 'sleepy' | 'surprised' | 'celebrate';
/** 등불 밝기 0(꺼짐)~3(가장 밝음) */
export type PaminiGlow = 0 | 1 | 2 | 3;

export const PAMINI_EXPRESSIONS: { key: PaminiExpression; label: string; glow: PaminiGlow; use: string }[] = [
  { key: 'default', label: '기본', glow: 1, use: '일반 안내, 로고' },
  { key: 'excited', label: '신남', glow: 3, use: '추천, 높은 점수' },
  { key: 'guide', label: '안내(날갯짓)', glow: 2, use: '첫 방문 안내, 사용법' },
  { key: 'sleepy', label: '졸림', glow: 0, use: '빈 화면' },
  { key: 'surprised', label: '당황', glow: 1, use: '오류' },
  { key: 'celebrate', label: '축하', glow: 3, use: '지원 완료, 확정, 리뷰 작성' },
];

export const PAMINI_COLORS = {
  body: '#2B2F6E', // 주색: 밤하늘 남색 (머리, 등, 가슴)
  bodyShade: '#1B1E4B', // 주색의 어두운 톤 (윤곽, 깃)
  belly: '#FFFFFF', // 흰 배
  wing: '#4F5BD0', // 날개와 꼬리의 파란 윤기
  beak: '#FFC83D', // 부리와 발: 등불 노랑
  lamp: '#FFE9A8', // 등불의 밝은 톤
  ink: '#15173B', // 눈동자
  cheek: '#FF8E7A', // 보조색 1: 코랄 (볼)
  dusk: '#A79BFF', // 보조색 2: 라벤더 (졸림 표시, 땀)
  lightOff: '#B4B7D6',
  iconBg: '#FFD23F', // 앱 아이콘 바탕(남색 몸이 잘 보이도록 노랑)
} as const;

const C = PAMINI_COLORS;

const DEFAULT_GLOW: Record<PaminiExpression, PaminiGlow> = {
  default: 1,
  excited: 3,
  guide: 2,
  sleepy: 0,
  surprised: 1,
  celebrate: 3,
};

export interface PaminiOptions {
  expression?: PaminiExpression;
  /** 지정하지 않으면 표정별 기본 밝기를 쓴다 */
  glow?: PaminiGlow;
  /** 16~24px용 단순형: 날개·꼬리·볼을 생략한다 */
  simple?: boolean;
  /** 노란 둥근 사각 배경을 깐다(앱 아이콘용) */
  background?: boolean;
  /** 접근성 제목. 비우면 장식용으로 취급한다 */
  title?: string;
}

/** 머리 깃 끝의 등불 */
function light(glow: PaminiGlow): string {
  const halo = [0, 11, 16, 22][glow];
  const haloOpacity = [0, 0.45, 0.6, 0.75][glow];
  const fill = [C.lightOff, C.lamp, '#FFE07A', '#FFD23F'][glow];
  const rays =
    glow === 3
      ? `<g class="pamini-rays" stroke="#F0B400" stroke-width="2.400" stroke-linecap="round"><path d="M60 2v5"/><path d="M45 9l3.500 3.500"/><path d="M75 9l-3.500 3.500"/><path d="M40 21h5"/><path d="M80 21h-5"/></g>`
      : '';
  return [
    halo ? `<circle class="pamini-halo" cx="60" cy="21" r="${halo}" fill="url(#pm-halo-${glow})" opacity="${haloOpacity}"/>` : '',
    `<path d="M60 38 Q54 31 60 26" fill="none" stroke="${C.bodyShade}" stroke-width="3.200" stroke-linecap="round"/>`,
    rays,
    `<circle class="pamini-light" cx="60" cy="21" r="6.500" fill="${fill}" stroke="${glow === 0 ? '#8C8FB5' : '#F0B400'}" stroke-width="1.600"/>`,
  ].join('');
}

/** 날개: 표정에 따라 올리거나 내린다 */
function wings(e: PaminiExpression): string {
  const wing = (cx: number, cy: number, rot: number) =>
    // 파란 날개에 흰 무늬(까치의 어깨 깃)
    `<g transform="rotate(${rot} ${cx} ${cy})"><ellipse cx="${cx}" cy="${cy}" rx="6.400" ry="11" fill="${C.wing}" stroke="${C.bodyShade}" stroke-width="1.400"/><ellipse cx="${cx}" cy="${cy + 2.500}" rx="3" ry="5.500" fill="#fff" opacity=".9"/></g>`;
  switch (e) {
    case 'excited':
    case 'celebrate':
      return wing(23, 76, 44) + wing(97, 76, -44);
    case 'guide':
      return wing(36, 94, 18) + wing(94, 82, -70);
    case 'surprised':
      return wing(27, 90, 62) + wing(93, 90, -62);
    default:
      return wing(36, 94, 18) + wing(84, 94, -18);
  }
}

function face(e: PaminiExpression): string {
  // 어두운 얼굴 위라서 눈은 흰자와 눈동자로 그리고, 감은 눈은 흰 선으로 그린다
  const eye = (cx: number, r = 5.600, pupil = 3) =>
    `<circle cx="${cx}" cy="61" r="${r}" fill="#fff"/><circle cx="${cx + 0.800}" cy="61.600" r="${pupil}" fill="${C.ink}"/><circle cx="${cx + 1.900}" cy="60.300" r="1" fill="#fff"/>`;
  const lid = `fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round"`;
  const beakClosed = `<path d="M54 69.500 Q60 66 66 69.500 L60 76 Z" fill="${C.beak}" stroke="#E0A300" stroke-width="1" stroke-linejoin="round"/>`;
  const beakOpen =
    `<path d="M53 69 Q60 65.500 67 69 L60 72.500 Z" fill="${C.beak}" stroke="#E0A300" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M54.500 72 L60 72.500 L65.500 72 L60 80.500 Z" fill="${C.cheek}" stroke="#E0A300" stroke-width="1" stroke-linejoin="round"/>`;
  switch (e) {
    case 'excited':
      return eye(47) + eye(73) + beakOpen;
    case 'guide':
      return eye(47) + `<path d="M68 61.500 Q73 57 78 61.500" ${lid}/>` + beakClosed;
    case 'sleepy':
      return (
        `<path d="M42 61 Q47 65 52 61" ${lid}/><path d="M68 61 Q73 65 78 61" ${lid}/>` +
        beakClosed +
        `<g class="pamini-zzz" fill="none" stroke="${C.dusk}" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M88 40h8l-8 9h8"/><path d="M100 26h6l-6 7h6"/></g>`
      );
    case 'surprised':
      return (
        eye(47, 6.600, 2.400) + eye(73, 6.600, 2.400) +
        `<ellipse cx="60" cy="73" rx="4" ry="4.800" fill="${C.beak}" stroke="#E0A300" stroke-width="1"/><ellipse cx="60" cy="73.500" rx="1.800" ry="2.400" fill="${C.ink}"/>` +
        `<path class="pamini-sweat" d="M93 44 q4 7 0 10 q-4 -3 0 -10z" fill="${C.dusk}"/>`
      );
    case 'celebrate':
      return `<path d="M42 63 Q47 56.500 52 63" ${lid}/><path d="M68 63 Q73 56.500 78 63" ${lid}/>` + beakOpen;
    default:
      return eye(47) + eye(73) + beakClosed;
  }
}

function confetti(): string {
  const bits: [number, number, string, number][] = [
    [14, 34, C.cheek, 20], [22, 60, C.dusk, -15], [102, 34, C.dusk, 30], [106, 62, C.cheek, -25],
    [28, 14, C.beak, 45], [94, 12, C.beak, -40],
  ];
  return `<g class="pamini-confetti">${bits
    .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="6" height="3.400" rx="1.200" fill="${c}" transform="rotate(${r} ${x + 3} ${y + 1.700})"/>`)
    .join('')}</g>`;
}

/** 야치 SVG 문자열을 만든다. viewBox는 120×120. */
export function paminiSvg(opts: PaminiOptions = {}): string {
  const e = opts.expression ?? 'default';
  const glow = opts.glow ?? DEFAULT_GLOW[e];
  const simple = opts.simple ?? false;
  const title = opts.title ? `<title>${opts.title.replace(/[<>&"]/g, '')}</title>` : '';
  const a11y = opts.title ? 'role="img"' : 'aria-hidden="true"';

  const defs = `<defs><radialGradient id="pm-halo-${glow}"><stop offset="0" stop-color="#FFC83D"/><stop offset="1" stop-color="#FFC83D" stop-opacity="0"/></radialGradient></defs>`;
  const bg = opts.background ? `<rect width="120" height="120" rx="26" fill="${C.iconBg}"/>` : '';

  const body = simple
    ? // 단순형: 한 덩어리 몸 + 흰 배 + 큰 눈 + 부리
      `<path d="M60 34c22 0 38 15 38 36 0 24-15 40-38 40S22 94 22 70c0-21 16-36 38-36z" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="2"/>` +
      `<ellipse cx="60" cy="92" rx="20" ry="14" fill="#fff"/>` +
      `<circle cx="45" cy="64" r="8" fill="#fff"/><circle cx="75" cy="64" r="8" fill="#fff"/><circle cx="46" cy="65" r="4.400" fill="${C.ink}"/><circle cx="76" cy="65" r="4.400" fill="${C.ink}"/>` +
      `<path d="M52 74 L60 70 L68 74 L60 82 Z" fill="${C.beak}"/>`
    : [
        // 긴 꼬리(까치의 특징): 몸 뒤로 비스듬히 뻗는다
        `<path d="M78 98 L113 104 Q116 108 112 110 L80 108 Z" fill="${C.wing}" stroke="${C.bodyShade}" stroke-width="1.400" stroke-linejoin="round"/>`,
        `<path d="M76 104 L106 115 Q108 119 104 119 L76 111 Z" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="1.400" stroke-linejoin="round"/>`,
        // 발
        `<ellipse cx="49" cy="112.500" rx="8" ry="4.400" fill="${C.beak}" stroke="#E0A300" stroke-width="1"/><ellipse cx="71" cy="112.500" rx="8" ry="4.400" fill="${C.beak}" stroke="#E0A300" stroke-width="1"/>`,
        wings(e),
        // 몸통과 머리(2등신): 머리가 살짝 더 크고 몸통과 부드럽게 이어진다
        `<path d="M60 36c20 0 34 12 34 29 0 9-4 16-10 21 2 3 3 7 3 11 0 10-11 16-27 16s-27-6-27-16c0-4 1-8 3-11-6-5-10-12-10-21 0-17 14-29 34-29z" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="1.800" stroke-linejoin="round"/>`,
        // 흰 배
        `<path d="M60 84c11 0 19 6 19 15 0 8-8 12.500-19 12.500S41 107 41 99c0-9 8-15 19-15z" fill="${C.belly}"/>`,
        // 볼
        `<ellipse cx="38.500" cy="70.500" rx="4.400" ry="2.900" fill="${C.cheek}" opacity=".85"/><ellipse cx="81.500" cy="70.500" rx="4.400" ry="2.900" fill="${C.cheek}" opacity=".85"/>`,
        face(e),
      ].join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" ${a11y}>${title}${defs}${bg}` +
    (e === 'celebrate' && !simple ? confetti() : '') +
    `<g class="pamini-figure">${light(glow)}<g class="pamini-body">${body}</g></g></svg>`
  );
}

/** 점수 구간 → 불빛 밝기와 표정 */
export function paminiForScore(score: number): { glow: PaminiGlow; expression: PaminiExpression } {
  if (score >= 80) return { glow: 3, expression: 'excited' };
  if (score >= 60) return { glow: 2, expression: 'default' };
  if (score >= 40) return { glow: 1, expression: 'default' };
  return { glow: 0, expression: 'sleepy' };
}
