// 콘텐츠 유형별 밤 풍경 그림(직접 그린 그림, 웹). 앱의 mobile/src/components/NightArt.tsx와 같은 그림이다.
// 사진이 없는 콘텐츠 카드의 썸네일에 깐다. 실제 현장 사진처럼 보이지 않게 단순한 도형과 앱의 색만 쓴다.
// 장식이라 화면 낭독기에는 읽히지 않는다. 그림은 240×160 비율이고 감싼 틀을 꽉 채우도록 잘라 낸다.
// 그러데이션 id는 모든 그림에서 내용이 같아서, 한 화면에 여럿 있어도 서로 어긋나지 않는다.
import type { ContentTypeKey } from '@/lib/domain/content-types';
import type { ReactNode } from 'react';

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
    <defs>
      <linearGradient id="nightA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={NIGHT3} />
        <stop offset="1" stopColor={NIGHT} />
      </linearGradient>
      <linearGradient id="nightB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={NIGHT4} />
        <stop offset="1" stopColor={NIGHT2} />
      </linearGradient>
      <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3B3F94" />
        <stop offset="0.65" stopColor="#6B4F9A" />
        <stop offset="1" stopColor="#D9826A" />
      </linearGradient>
      <radialGradient id="glowY">
        <stop offset="0" stopColor={LAMP} stopOpacity={0.9} />
        <stop offset="1" stopColor={LAMP} stopOpacity={0} />
      </radialGradient>
      <radialGradient id="glowO">
        <stop offset="0" stopColor={MORNING} stopOpacity={0.8} />
        <stop offset="1" stopColor={MORNING} stopOpacity={0} />
      </radialGradient>
    </defs>
  );
}

// 마켓·팝업: 전구 줄과 줄무늬 차양
const goods = (
  <>
    <rect width="240" height="160" fill="url(#nightB)" />
    <path d="M-10 26 Q60 56 120 30 T250 30" fill="none" stroke={LAMP_SOFT} strokeOpacity={0.5} strokeWidth={1.5} />
    <g fill="url(#glowY)" opacity={0.7}>
      <circle cx="46" cy="44" r="14" />
      <circle cx="104" cy="37" r="14" />
      <circle cx="166" cy="34" r="14" />
    </g>
    <g fill={LAMP}>
      {[18, 46, 76, 104, 136, 166, 196, 226].map((x, i) => (
        <circle key={x} cx={x} cy={[35, 44, 46, 37, 30, 34, 34, 30][i]} r="3.5" />
      ))}
    </g>
    <rect x="44" y="96" width="152" height="64" fill={NIGHT} />
    <path d="M36 78h168l-8 22H44z" fill="#FFFFFF" />
    <g fill={LAMP}>
      <path d="M36 78h21l-2 22H44z" />
      <path d="M78 78h21l-1 22H80z" />
      <path d="M120 78h21v22h-21z" />
      <path d="M162 78h21l1 22h-21z" />
    </g>
    <path d="M44 100q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0q10 8 19 0" fill="none" stroke="#FFFFFF" strokeWidth={3} />
    <rect x="62" y="116" width="20" height="26" rx="3" fill={MORNING} />
    <rect x="90" y="122" width="18" height="20" rx="3" fill={MINT} />
    <rect x="116" y="112" width="22" height="30" rx="3" fill={PERI} />
    <rect x="146" y="120" width="20" height="22" rx="3" fill={CORAL} />
    <rect x="52" y="142" width="136" height="6" rx="2" fill={NIGHT3} />
  </>
);

// 음식: 김이 오르는 그릇과 꼬치
const food = (
  <>
    <rect width="240" height="160" fill="url(#nightA)" />
    <circle cx="120" cy="96" r="70" fill="url(#glowO)" opacity={0.6} />
    <g fill="none" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round">
      <path d="M100 58c-8-10 8-16 0-26" />
      <path d="M120 54c-8-10 8-16 0-26" />
      <path d="M140 58c-8-10 8-16 0-26" />
    </g>
    <path d="M64 92h112c0 30-25 46-56 46s-56-16-56-46z" fill="#FFFFFF" />
    <path d="M64 92h112" stroke={LAMP} strokeWidth={6} strokeLinecap="round" />
    <path d="M78 104h84" stroke={MORNING} strokeWidth={4} strokeLinecap="round" opacity={0.7} />
    <g stroke={LINE} strokeWidth={3} strokeLinecap="round">
      <path d="M176 40l30 88" />
      <path d="M190 36l30 88" />
    </g>
    <circle cx="182" cy="58" r="7" fill={MORNING} />
    <circle cx="188" cy="76" r="7" fill={MORNING} />
    <circle cx="198" cy="54" r="7" fill={CORAL} />
    <circle cx="204" cy="72" r="7" fill={CORAL} />
  </>
);

// 클래스: 향초와 작업대
const klass = (
  <>
    <rect width="240" height="160" fill="url(#dusk)" />
    <circle cx="120" cy="66" r="56" fill="url(#glowY)" />
    <rect x="0" y="122" width="240" height="38" fill={NIGHT2} />
    <path d="M120 44c-9 12-8 22 0 26c8-4 9-14 0-26z" fill={LAMP} />
    <path d="M120 54c-4 6-3 10 0 12c3-2 4-6 0-12z" fill="#FFFFFF" />
    <rect x="100" y="70" width="40" height="54" rx="8" fill="#FFFFFF" />
    <rect x="100" y="84" width="40" height="10" fill={LAMP_SOFT} />
    <rect x="58" y="96" width="28" height="28" rx="6" fill={PERI} />
    <rect x="62" y="90" width="20" height="8" rx="2" fill={PALE} />
    <rect x="156" y="88" width="26" height="36" rx="13" fill={MINT} />
  </>
);

// 체험: 펼친 카드와 별
const experience = (
  <>
    <rect width="240" height="160" fill="url(#nightB)" />
    <g fill="#FFFFFF" opacity={0.7}>
      <circle cx="30" cy="26" r="1.6" />
      <circle cx="210" cy="20" r="1.6" />
      <circle cx="190" cy="60" r="1.2" />
      <circle cx="44" cy="70" r="1.2" />
      <circle cx="160" cy="14" r="1.2" />
    </g>
    <circle cx="120" cy="82" r="64" fill="url(#glowY)" opacity={0.55} />
    <g transform="rotate(-18 120 140)">
      <rect x="98" y="46" width="48" height="76" rx="7" fill="#FFFFFF" />
      <rect x="104" y="52" width="36" height="64" rx="4" fill="none" stroke={NIGHT4} strokeWidth={2} />
    </g>
    <g transform="rotate(16 120 140)">
      <rect x="98" y="46" width="48" height="76" rx="7" fill="#FFFFFF" />
      <rect x="104" y="52" width="36" height="64" rx="4" fill="none" stroke={NIGHT4} strokeWidth={2} />
    </g>
    <rect x="96" y="40" width="48" height="76" rx="7" fill={LAMP} />
    <path d="M120 62l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill={NIGHT2} />
  </>
);

// 투어·모임: 골목길과 등불, 위치 핀
const tour = (
  <>
    <rect width="240" height="160" fill="url(#nightA)" />
    <path d="M0 160L70 70h20L60 160z" fill={NIGHT3} />
    <path d="M240 160L170 70h-20l30 90z" fill={NIGHT3} />
    <path d="M60 160L90 70h60l30 90z" fill={NIGHT4} />
    <path d="M120 160V70" fill="none" stroke={LAMP} strokeWidth={2} strokeDasharray="6 8" opacity={0.8} />
    <g fill="url(#glowY)">
      <circle cx="52" cy="58" r="20" />
      <circle cx="190" cy="58" r="20" />
      <circle cx="84" cy="74" r="12" />
      <circle cx="158" cy="74" r="12" />
    </g>
    <g fill={LAMP}>
      <rect x="48" y="52" width="8" height="12" rx="3" />
      <rect x="186" y="52" width="8" height="12" rx="3" />
      <rect x="81" y="70" width="6" height="8" rx="2" />
      <rect x="155" y="70" width="6" height="8" rx="2" />
    </g>
    <path d="M120 20a14 14 0 0 1 14 14c0 11-14 24-14 24s-14-13-14-24a14 14 0 0 1 14-14z" fill={MORNING} />
    <circle cx="120" cy="34" r="5" fill="#FFFFFF" />
  </>
);

// 공연: 마이크와 조명, 음표
const performance = (
  <>
    <rect width="240" height="160" fill="url(#nightA)" />
    <path d="M120 0L70 160h100z" fill={LAMP} opacity={0.18} />
    <ellipse cx="120" cy="148" rx="60" ry="10" fill={LAMP} opacity={0.35} />
    <rect x="108" y="40" width="24" height="44" rx="12" fill="#FFFFFF" />
    <path d="M108 58h24" stroke={LINE} strokeWidth={2} />
    <path d="M100 74a20 20 0 0 0 40 0" fill="none" stroke="#FFFFFF" strokeWidth={4} />
    <path d="M120 94v44M104 140h32" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
    <path d="M54 52v26a7 7 0 1 1-3-6V58l18-4v20a7 7 0 1 1-3-6V56z" fill={LAMP} />
    <path d="M180 40v22a6 6 0 1 1-3-5V40z" fill={CORAL} />
  </>
);

// 전시: 벽의 액자 두 점과 조명
const exhibition = (
  <>
    <rect width="240" height="160" fill={PALE} />
    <rect x="0" y="126" width="240" height="34" fill={PERI} />
    <g fill={LAMP} opacity={0.35}>
      <path d="M70 10l-26 60h52z" />
      <path d="M170 10l-26 60h52z" />
    </g>
    <rect x="40" y="40" width="60" height="74" rx="4" fill={NIGHT2} />
    <rect x="46" y="46" width="48" height="62" fill={NIGHT4} />
    <circle cx="80" cy="62" r="7" fill={LAMP} />
    <path d="M46 108l18-22 12 12 8-8 10 18z" fill={MINT} />
    <rect x="140" y="34" width="62" height="80" rx="4" fill={NIGHT2} />
    <rect x="146" y="40" width="50" height="68" fill={NIGHT3} />
    <path d="M146 108V80l10-8 10 8 10-12 10 10 10-6v36z" fill={NIGHT2} />
    <g fill={LAMP}>
      <rect x="152" y="86" width="3" height="4" />
      <rect x="170" y="82" width="3" height="4" />
      <rect x="186" y="88" width="3" height="4" />
    </g>
  </>
);

// 야경 명소(서울의 다른 밤): 강 위의 다리 조명과 건물 불빛, 물에 비친 빛
const view = (
  <>
    <rect width="240" height="160" fill="url(#nightB)" />
    <g fill="#FFFFFF" opacity={0.7}>
      <circle cx="24" cy="20" r="1.4" />
      <circle cx="70" cy="34" r="1.1" />
      <circle cx="200" cy="16" r="1.5" />
      <circle cx="168" cy="40" r="1.1" />
    </g>
    <circle cx="190" cy="34" r="11" fill={LAMP_SOFT} />
    <path d="M0 92h18V70h14v22h12V58h18v34h14V76h16v16h20V64h14v28h18V80h12v12h22V68h16v24h18V74h14v18h14v20H0z" fill={NIGHT} />
    <g fill={LAMP}>
      <rect x="22" y="76" width="3" height="4" />
      <rect x="48" y="64" width="3" height="4" />
      <rect x="54" y="74" width="3" height="4" />
      <rect x="112" y="70" width="3" height="4" />
      <rect x="160" y="84" width="3" height="4" />
      <rect x="178" y="74" width="3" height="4" />
      <rect x="214" y="80" width="3" height="4" />
    </g>
    <rect x="0" y="104" width="240" height="56" fill={NIGHT2} />
    <path d="M0 100h240" stroke={MORNING} strokeWidth={3} />
    <g stroke={LAMP} strokeWidth={2}>
      {[20, 60, 100, 140, 180, 220].map((x) => (
        <path key={x} d={`M${x} 100v8`} />
      ))}
    </g>
    <g fill={LAMP} opacity={0.55}>
      <rect x="14" y="116" width="40" height="2.5" rx="1.2" />
      <rect x="80" y="124" width="56" height="2.5" rx="1.2" />
      <rect x="160" y="114" width="44" height="2.5" rx="1.2" />
      <rect x="40" y="138" width="30" height="2.5" rx="1.2" />
      <rect x="150" y="142" width="50" height="2.5" rx="1.2" />
    </g>
    <g fill={MORNING} opacity={0.6}>
      <rect x="96" y="132" width="22" height="2.5" rx="1.2" />
      <rect x="196" y="128" width="20" height="2.5" rx="1.2" />
    </g>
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

/** 그림이 어두운지(위에 흰 글자를 얹을 수 있는지). 전시만 밝은 벽이다 */
export function isDarkArt(type: NightArtKind): boolean {
  return type !== 'EXHIBITION';
}

export function NightArt({ type, className = '' }: { type: NightArtKind; className?: string }) {
  return (
    <svg viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice" className={`block ${className}`} aria-hidden focusable="false" style={{ background: isDarkArt(type) ? NIGHT2 : PALE }}>
      <Grads />
      {ART[type] ?? goods}
    </svg>
  );
}
