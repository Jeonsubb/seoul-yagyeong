// 파민이: 밤자리의 길잡이 캐릭터. 완전히 새로 그린 오리지널 SVG다(외부 이미지 없음).
// 머리 위 작은 불빛이 달린 둥글고 말랑한 2등신 캐릭터이며, 신날수록 불빛이 밝아진다.
// 문자열을 만드는 순수 함수라서 React 컴포넌트, Leaflet 마커, 아이콘 생성 스크립트가 같은 그림을 쓴다.
// 캐릭터 설정과 사용 규칙은 docs/character.md에 있다.

export type PaminiExpression = 'default' | 'excited' | 'guide' | 'sleepy' | 'surprised' | 'celebrate';
/** 불빛 밝기 0(꺼짐)~3(가장 밝음) */
export type PaminiGlow = 0 | 1 | 2 | 3;

export const PAMINI_EXPRESSIONS: { key: PaminiExpression; label: string; glow: PaminiGlow; use: string }[] = [
  { key: 'default', label: '기본', glow: 1, use: '일반 안내, 로고' },
  { key: 'excited', label: '신남', glow: 3, use: '추천, 높은 점수' },
  { key: 'guide', label: '안내(손짓)', glow: 2, use: '첫 방문 안내, 사용법' },
  { key: 'sleepy', label: '졸림', glow: 0, use: '빈 화면' },
  { key: 'surprised', label: '당황', glow: 1, use: '오류' },
  { key: 'celebrate', label: '축하', glow: 3, use: '지원 완료, 확정, 리뷰 작성' },
];

export const PAMINI_COLORS = {
  body: '#FFD15C', // 주색: 따뜻한 노랑
  bodyShade: '#F5B93A', // 주색의 어두운 톤 (발, 줄기)
  belly: '#FFE9A8', // 주색의 밝은 톤 (배, 불빛)
  ink: '#1B2150', // 눈·입 (앱 배경의 남색 계열)
  cheek: '#FF8E7A', // 보조색 1: 코랄
  dusk: '#A79BFF', // 보조색 2: 라벤더
  lightOff: '#8C8FB5',
  night: '#0E1433',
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
  /** 16~24px용 단순형: 팔다리·볼·입을 생략한다 */
  simple?: boolean;
  /** 남색 둥근 사각 배경을 깐다(앱 아이콘용) */
  background?: boolean;
  /** 접근성 제목. 비우면 장식용으로 취급한다 */
  title?: string;
}

function light(glow: PaminiGlow): string {
  const halo = [0, 11, 16, 22][glow];
  const haloOpacity = [0, 0.4, 0.55, 0.7][glow];
  const fill = [C.lightOff, C.belly, '#FFF4CC', '#FFFFFF'][glow];
  const rays =
    glow === 3
      ? `<g class="pamini-rays" stroke="${C.bodyShade}" stroke-width="2.4" stroke-linecap="round"><path d="M60 2v5"/><path d="M45 9l3.5 3.5"/><path d="M75 9l-3.5 3.5"/><path d="M40 21h5"/><path d="M80 21h-5"/></g>`
      : '';
  return [
    halo
      ? `<circle class="pamini-halo" cx="60" cy="21" r="${halo}" fill="url(#pm-halo-${glow})" opacity="${haloOpacity}"/>`
      : '',
    `<path d="M60 38 Q54 31 60 26" fill="none" stroke="${C.bodyShade}" stroke-width="3.2" stroke-linecap="round"/>`,
    rays,
    `<circle class="pamini-light" cx="60" cy="21" r="6.5" fill="${fill}" stroke="${glow === 0 ? '#6E7199' : C.bodyShade}" stroke-width="1.6"/>`,
  ].join('');
}

function arms(e: PaminiExpression): string {
  const arm = (cx: number, cy: number, rot: number) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="5.6" ry="9.5" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="1.4" transform="rotate(${rot} ${cx} ${cy})"/>`;
  switch (e) {
    case 'excited':
    case 'celebrate':
      return arm(24, 77, 42) + arm(96, 77, -42);
    case 'guide':
      return arm(37, 94, 20) + arm(92, 84, -72);
    case 'surprised':
      return arm(28, 90, 64) + arm(92, 90, -64);
    default:
      return arm(37, 94, 20) + arm(83, 94, -20);
  }
}

function face(e: PaminiExpression): string {
  const eye = (cx: number, r = 3.7) => `<circle cx="${cx}" cy="62" r="${r}" fill="${C.ink}"/>`;
  const stroke = `fill="none" stroke="${C.ink}" stroke-width="2.8" stroke-linecap="round"`;
  switch (e) {
    case 'excited':
      return eye(48) + eye(72) + `<path d="M52.5 70 Q60 81 67.5 70 Z" fill="${C.ink}"/>`;
    case 'guide':
      return eye(48) + `<path d="M68 62 Q72 58 76 62" ${stroke}/>` + `<path d="M54 71 Q60 76 66 71" ${stroke}/>`;
    case 'sleepy':
      return (
        `<path d="M44 62 Q48 65.5 52 62" ${stroke}/><path d="M68 62 Q72 65.5 76 62" ${stroke}/>` +
        `<ellipse cx="60" cy="73" rx="2.6" ry="2.2" fill="${C.ink}"/>` +
        `<g class="pamini-zzz" fill="none" stroke="${C.dusk}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M88 40h8l-8 9h8"/><path d="M100 26h6l-6 7h6"/></g>`
      );
    case 'surprised':
      return (
        eye(48, 4.6) + eye(72, 4.6) +
        `<circle cx="49.4" cy="60.4" r="1.3" fill="#fff"/><circle cx="73.4" cy="60.4" r="1.3" fill="#fff"/>` +
        `<ellipse cx="60" cy="74" rx="3.6" ry="4.6" fill="${C.ink}"/>` +
        `<path class="pamini-sweat" d="M93 44 q4 7 0 10 q-4 -3 0 -10z" fill="${C.dusk}"/>`
      );
    case 'celebrate':
      return (
        `<path d="M44 64 Q48 57.5 52 64" ${stroke}/><path d="M68 64 Q72 57.5 76 64" ${stroke}/>` +
        `<path d="M52 70 Q60 82 68 70 Z" fill="${C.ink}"/>`
      );
    default:
      return eye(48) + eye(72) + `<path d="M55 71 Q60 75.5 65 71" ${stroke}/>`;
  }
}

function confetti(): string {
  const bits: [number, number, string, number][] = [
    [14, 34, C.cheek, 20], [22, 60, C.dusk, -15], [102, 34, C.dusk, 30], [106, 62, C.cheek, -25],
    [28, 14, C.belly, 45], [94, 12, C.belly, -40],
  ];
  return `<g class="pamini-confetti">${bits
    .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="6" height="3.4" rx="1.2" fill="${c}" transform="rotate(${r} ${x + 3} ${y + 1.7})"/>`)
    .join('')}</g>`;
}

/** 파민이 SVG 문자열을 만든다. viewBox는 120×120. */
export function paminiSvg(opts: PaminiOptions = {}): string {
  const e = opts.expression ?? 'default';
  const glow = opts.glow ?? DEFAULT_GLOW[e];
  const simple = opts.simple ?? false;
  const title = opts.title ? `<title>${opts.title.replace(/[<>&"]/g, '')}</title>` : '';
  const a11y = opts.title ? 'role="img"' : 'aria-hidden="true"';

  const defs = `<defs><radialGradient id="pm-halo-${glow}"><stop offset="0" stop-color="#FFC83D"/><stop offset="1" stop-color="#FFC83D" stop-opacity="0"/></radialGradient></defs>`;
  const bg = opts.background ? `<rect width="120" height="120" rx="26" fill="${C.night}"/>` : '';

  const body = simple
    ? // 단순형: 한 덩어리 몸 + 큰 눈
      `<path d="M60 34c22 0 38 15 38 36 0 24-15 40-38 40S22 94 22 70c0-21 16-36 38-36z" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="2"/>` +
      `<circle cx="46" cy="68" r="6" fill="${C.ink}"/><circle cx="74" cy="68" r="6" fill="${C.ink}"/>`
    : [
        // 발
        `<ellipse cx="49" cy="112" rx="8.5" ry="5" fill="${C.bodyShade}"/><ellipse cx="71" cy="112" rx="8.5" ry="5" fill="${C.bodyShade}"/>`,
        arms(e),
        // 몸통과 머리(2등신): 머리가 살짝 더 크고 몸통과 부드럽게 이어진다
        `<path d="M60 36c20 0 34 12 34 29 0 9-4 16-10 21 2 3 3 7 3 11 0 10-11 16-27 16s-27-6-27-16c0-4 1-8 3-11-6-5-10-12-10-21 0-17 14-29 34-29z" fill="${C.body}" stroke="${C.bodyShade}" stroke-width="1.8" stroke-linejoin="round"/>`,
        `<ellipse cx="60" cy="98" rx="13" ry="9" fill="${C.belly}" opacity=".85"/>`,
        // 볼
        `<ellipse cx="40.5" cy="70" rx="4.6" ry="3" fill="${C.cheek}" opacity=".75"/><ellipse cx="79.5" cy="70" rx="4.6" ry="3" fill="${C.cheek}" opacity=".75"/>`,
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
