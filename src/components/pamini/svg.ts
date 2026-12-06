// 야치: 서울야경의 길잡이 캐릭터. 서울시의 새인 까치를 바탕으로 완전히 새로 그린 오리지널 SVG다(외부 이미지 없음).
// 이름은 밤 야(夜)와 까치의 치를 합쳤다. 왼쪽을 보고 앉은 3/4 옆모습의 까치로, 머리가 조금 큰 귀여운 비율이다.
// 까치로 읽히게 하는 특징: 푸른빛에서 청록으로 바뀌는 긴 꼬리, 어깨의 흰 띠, 흰 배, 검은 부리.
// 부리에 청사초롱을 물고 밤길을 비춘다. 초롱은 등불 밝기(0~3)를 따르고, 밤 도장을 모을수록 밝아진다.
// "까치는 반짝이는 것을 모은다", "까치가 울면 반가운 손님이 온다"는 이야기를 도장판과 확정 축하에 이었다.
// 문자열을 만드는 순수 함수라서 React 컴포넌트, Leaflet 마커, 앱(SvgXml), 아이콘 생성 스크립트가 같은 그림을 쓴다.
// 캐릭터 설정과 사용 규칙은 docs/character.md에 있다.
// (코드 안의 이름 pamini는 처음 캐릭터 "파민이" 때의 식별자를 그대로 둔 것이다.)
//
// 그림은 140×100쯤의 가로로 긴 판에 그린 뒤 120×120 viewBox 가운데에 맞춰 줄인다(쓰는 곳은 모두 정사각형으로 놓는다).
// 웹의 CSS 애니메이션이 쓰는 클래스(pamini-figure, -body, -light, -halo, -rays, -zzz, -confetti, -sweat)는 그대로 둔다.

export type PaminiExpression = 'default' | 'excited' | 'guide' | 'sleepy' | 'surprised' | 'celebrate';
/** 초롱 밝기 0(꺼짐)~3(가장 밝음) */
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
  body: '#17193F', // 주색: 밤하늘보다 짙은 남색 (머리, 등, 가슴)
  bodyHi: '#2C3178', // 머리·몸의 윤기(둥근 그러데이션의 밝은 쪽)
  belly: '#FFFFFF', // 흰 배와 어깨의 흰 띠
  wing: '#3A55CF', // 날개와 꼬리의 푸른 윤기
  sheen: '#2FB3A3', // 꼬리 끝의 청록 윤기
  tailShade: '#1F2466', // 아래쪽 꼬리깃
  beak: '#2A2E63', // 부리와 발: 짙은 남색(까치의 검은 부리)
  lanternBlue: '#3B5BDB', // 청사초롱의 푸른 몸
  lanternRed: '#E5533A', // 청사초롱의 붉은 띠와 술
  lamp: '#FFD23F', // 초롱 불빛: 등불 노랑
  ink: '#15173B', // 눈동자
  cheek: '#FF8E7A', // 보조색 1: 코랄 (볼, 벌린 부리)
  dusk: '#A79BFF', // 보조색 2: 라벤더 (졸림 표시, 땀)
  lightOff: '#B4B7D6',
  iconBg: '#FFD23F', // 앱 아이콘 바탕(짙은 몸과 흰 배가 잘 보이도록 노랑)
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
  /** 16~24px용 단순형: 한 덩어리 몸, 흰 배, 꼬리, 부리, 초롱 점만 남긴다 */
  simple?: boolean;
  /** 노란 둥근 사각 배경을 깐다(앱 아이콘용) */
  background?: boolean;
  /** 접근성 제목. 비우면 장식용으로 취급한다 */
  title?: string;
}

/** 그러데이션. id가 같으면 내용도 같게 둬서, 한 문서에 야치가 여럿 있어도 서로 어긋나지 않는다 */
const DEFS =
  `<defs>` +
  `<linearGradient id="pm-tail" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#232A78"/><stop offset=".55" stop-color="${C.wing}"/><stop offset="1" stop-color="${C.sheen}"/></linearGradient>` +
  `<linearGradient id="pm-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20266B"/><stop offset=".6" stop-color="#3550C8"/><stop offset="1" stop-color="#2FA89E"/></linearGradient>` +
  `<radialGradient id="pm-head" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${C.bodyHi}"/><stop offset="1" stop-color="${C.body}"/></radialGradient>` +
  `<radialGradient id="pm-halo"><stop offset="0" stop-color="#FFC83D" stop-opacity=".85"/><stop offset="1" stop-color="#FFC83D" stop-opacity="0"/></radialGradient>` +
  `</defs>`;

/** 부리에 문 청사초롱: 파란 몸에 위아래 붉은 띠, 안에서 노란 불빛. (x, y)는 위쪽 고리 */
function lantern(glow: PaminiGlow): string {
  const x = 14;
  const y = 57;
  const halo = [0, 13, 19, 25][glow];
  const inner = [C.lightOff, '#FFE9A8', '#FFE07A', C.lamp][glow];
  const rays =
    glow === 3
      ? `<g class="pamini-rays" stroke="#F0B400" stroke-width="2.2" stroke-linecap="round"><path d="M${x - 14} ${y + 4}l-4-3"/><path d="M${x - 15} ${y + 13}h-5"/><path d="M${x - 14} ${y + 22}l-4 3"/></g>`
      : '';
  return (
    (halo ? `<circle class="pamini-halo" cx="${x}" cy="${y + 11}" r="${halo}" fill="url(#pm-halo)"/>` : '') +
    rays +
    `<path d="M${x} ${y - 9}V${y}" stroke="#8C8FB5" stroke-width="1.3"/>` +
    `<rect x="${x - 5}" y="${y - 2}" width="10" height="3" rx="1" fill="${C.body}"/>` +
    `<rect x="${x - 8}" y="${y + 1}" width="16" height="20" rx="6" fill="${C.lanternBlue}"/>` +
    `<ellipse class="pamini-light" cx="${x}" cy="${y + 11}" rx="4.6" ry="6.6" fill="${inner}" opacity="${glow ? 0.95 : 0.6}"/>` +
    `<path d="M${x - 7.4} ${y + 4.5}H${x + 7.4}M${x - 7.4} ${y + 17.5}H${x + 7.4}" stroke="${C.lanternRed}" stroke-width="3"/>` +
    `<rect x="${x - 5}" y="${y + 21}" width="10" height="3" rx="1" fill="${C.body}"/>` +
    `<path d="M${x} ${y + 24}v6" stroke="${C.lanternRed}" stroke-width="2" stroke-linecap="round"/>`
  );
}

/** 눈과 부리. 어두운 얼굴 위라서 눈은 흰자와 눈동자로, 감은 눈은 흰 선으로 그린다 */
function face(e: PaminiExpression): string {
  const open = (px: number, hi = 1.3) =>
    `<circle cx="41" cy="39" r="6.2" fill="#fff"/><circle cx="${px}" cy="39.8" r="3.6" fill="${C.ink}"/><circle cx="${px + 1.4}" cy="38.2" r="${hi}" fill="#fff"/>`;
  const lid = `fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"`;
  const beak = `<path d="M27.5 40 L12 44.5 L27.5 49 Q30.5 44.5 27.5 40 Z" fill="${C.beak}"/><path d="M27.5 40 L12 44.5" stroke="#4A4F8F" stroke-width="1"/>`;
  // 벌린 부리: 아래 부리를 조금 내리고 안쪽에 코랄
  const beakOpen =
    `<path d="M27.5 40 L12 43.5 L27.5 46 Z" fill="${C.beak}"/><path d="M27.5 46.5 L14 48.5 L27.5 50.5 Q29.5 48.5 27.5 46.5 Z" fill="${C.beak}"/>` +
    `<path d="M16 46.2 L27 47.2" stroke="${C.cheek}" stroke-width="1.8" stroke-linecap="round"/>`;
  switch (e) {
    case 'excited':
      return open(39.8, 1.8) + `<circle cx="42.6" cy="41.4" r=".8" fill="#fff"/>` + beakOpen;
    case 'guide':
      return open(39.2) + beak;
    case 'sleepy':
      return (
        `<path d="M35.5 39 Q41 43.5 46.5 39" ${lid}/>` +
        beak +
        `<g class="pamini-zzz" fill="none" stroke="${C.dusk}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M58 16h7l-7 8h7"/><path d="M70 6h5l-5 6h5"/></g>`
      );
    case 'surprised':
      return (
        `<circle cx="41" cy="39" r="7" fill="#fff"/><circle cx="40.4" cy="39.6" r="2.4" fill="${C.ink}"/>` +
        beak +
        `<path class="pamini-sweat" d="M58 22 q4 7 0 10 q-4 -3 0 -10z" fill="${C.dusk}"/>`
      );
    case 'celebrate':
      return `<path d="M35.5 40.5 Q41 34 46.5 40.5" ${lid}/>` + beakOpen;
    default:
      return open(39.8) + beak;
  }
}

function confetti(): string {
  const bits: [number, number, string, number][] = [
    [96, 18, C.cheek, 20], [108, 34, C.dusk, -15], [84, 8, C.lamp, 40], [118, 16, C.lamp, -30], [76, 22, C.dusk, 10],
  ];
  return `<g class="pamini-confetti">${bits
    .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="7" height="3.6" rx="1.2" fill="${c}" transform="rotate(${r} ${x + 3} ${y + 2})"/>`)
    .join('')}</g>`;
}

/** 140×100쯤의 판에 그린 그림을 120×120 가운데에 맞춘다 */
const FIT = 'translate(-2 9) scale(0.88)';

function fullBody(e: PaminiExpression, glow: PaminiGlow): string {
  // 신남·안내·축하에는 날개를 들어 올린다
  const wingUp = e === 'excited' || e === 'guide' || e === 'celebrate';
  return [
    // 긴 꼬리: 두 겹(아래는 짙은 깃, 위는 푸른빛에서 청록으로)
    `<path d="M80 75 L124 104 Q129 109 123 111 L76 85 Z" fill="${C.tailShade}"/>`,
    `<path d="M82 66 L133 91 Q139 96 133 100 L79 80 Z" fill="url(#pm-tail)"/>`,
    // 발
    `<path d="M55 92v6M51 98.5h8M67 92v6M63 98.5h8" stroke="${C.beak}" stroke-width="2.6" stroke-linecap="round"/>`,
    // 몸과 흰 배
    `<path d="M33 56 C33 38 48 27 65 28 C84 29 97 43 95 61 C93 79 79 92 61 92 C44 92 33 76 33 56 Z" fill="url(#pm-head)"/>`,
    `<path d="M36 66 Q50 76 66 75 Q80 74 90 70 C88 83 76 92 61 92 C46 92 37 81 36 66 Z" fill="${C.belly}"/>`,
    // 머리
    `<circle cx="45" cy="41" r="20" fill="url(#pm-head)"/>`,
    // 날개와 어깨의 흰 띠
    `<g${wingUp ? ` transform="rotate(-28 60 56) translate(2 -2)"` : ''}>` +
      `<path d="M55 50 C67 42 87 44 95 58 C99 66 97 74 91 78 C81 72 65 64 55 50 Z" fill="url(#pm-wing)"/>` +
      `<path d="M57 51 C70 48.5 84 49.5 94 55 L92.5 58.5 C83 54.5 70 54 58.5 55.5 Q55.5 53.5 57 51 Z" fill="${C.belly}"/>` +
      `<path d="M70 62 C78 64 86 68 91 74" fill="none" stroke="${C.sheen}" stroke-width="1.6" opacity=".7"/>` +
      `</g>`,
    // 볼
    `<ellipse cx="47" cy="50" rx="4.4" ry="2.6" fill="${C.cheek}" opacity=".8"/>`,
    face(e),
    lantern(glow),
  ].join('');
}

function simpleBody(glow: PaminiGlow, onYellow: boolean): string {
  return (
    `<path d="M70 66 L112 88 Q116 94 110 96 L66 80 Z" fill="${C.wing}"/>` +
    `<path d="M28 54 C28 36 42 26 58 26 C78 26 90 40 88 58 C86 78 72 90 56 90 C40 90 28 76 28 54 Z" fill="${C.body}"/>` +
    `<path d="M31 64 Q46 74 62 73 Q76 72 86 67 C83 81 72 90 56 90 C42 90 33 80 31 64 Z" fill="${C.belly}"/>` +
    `<circle cx="42" cy="44" r="5.6" fill="#fff"/><circle cx="41" cy="44.6" r="3" fill="${C.ink}"/>` +
    `<path d="M28 42 L12 47 L28 52 Z" fill="${C.beak}"/>` +
    `<path d="M15 51V60" stroke="#8C8FB5" stroke-width="1.8"/>` +
    // 노란 아이콘 바탕 위에서는 초롱 점이 묻히지 않게 붉은 초롱색으로 칠한다
    `<circle class="pamini-light" cx="15" cy="66" r="7" fill="${!glow ? C.lightOff : onYellow ? C.lanternRed : C.lamp}"/>`
  );
}

/** 야치 SVG 문자열을 만든다. viewBox는 120×120. */
export function paminiSvg(opts: PaminiOptions = {}): string {
  const e = opts.expression ?? 'default';
  const glow = opts.glow ?? DEFAULT_GLOW[e];
  const simple = opts.simple ?? false;
  const title = opts.title ? `<title>${opts.title.replace(/[<>&"]/g, '')}</title>` : '';
  const a11y = opts.title ? 'role="img"' : 'aria-hidden="true"';
  const bg = opts.background ? `<rect width="120" height="120" rx="26" fill="${C.iconBg}"/>` : '';

  const figure = simple
    ? // 단순형은 판이 작아서 조금 더 크게 맞춘다
      `<g class="pamini-figure" transform="translate(-2 4) scale(1)"><g class="pamini-body">${simpleBody(glow, !!opts.background)}</g></g>`
    : `<g transform="${FIT}">${e === 'celebrate' ? confetti() : ''}<g class="pamini-figure"><g class="pamini-body">${fullBody(e, glow)}</g></g></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" ${a11y}>${title}${simple ? '' : DEFS}${bg}${figure}</svg>`;
}

/** 점수 구간 → 불빛 밝기와 표정 */
export function paminiForScore(score: number): { glow: PaminiGlow; expression: PaminiExpression } {
  if (score >= 80) return { glow: 3, expression: 'excited' };
  if (score >= 60) return { glow: 2, expression: 'default' };
  if (score >= 40) return { glow: 1, expression: 'default' };
  return { glow: 0, expression: 'sleepy' };
}
