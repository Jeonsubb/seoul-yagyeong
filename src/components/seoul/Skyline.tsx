// 서울의 밤 풍경 일러스트(직접 그린 SVG). 남산과 탑, 한강 다리, 기와지붕, 빌딩 숲을 단순한 실루엣으로 그린다.
// 서울시의 로고·슬로건·캐릭터는 쓰지 않는다. 해는 2026년 서울색 "모닝옐로우"(#FE9C00)에서 색을 가져왔다:
// 아침 해의 색이 밤에는 불빛으로 남는다는 뜻이다(24시간 활력).
// 장식이므로 화면 낭독기에는 읽히지 않는다.

const NIGHT = '#262A63';
const FAR = '#9AA0DA';
const LAMP = '#FFD23F';
const MORNING = '#FE9C00';

/** 창문: 건물 위에 작은 불빛을 격자로 찍는다 */
function windows(x: number, y: number, cols: number, rows: number, lit: number[]): string {
  let d = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (lit.includes(r * cols + c)) d += `M${x + c * 6} ${y + r * 8}h3v4h-3z`;
  return d;
}

/** 야치가 앉는 자리: 왼쪽 빌딩(가로 88~110) 지붕(세로 62)의 가운데. 야치 그림(120×120)에서 발은 (51.7, 95.7)쯤이다 */
const PERCH = { x: 99, y: 62, size: 72, footX: 51.7, footY: 95.7 };

/**
 * perch에 야치 SVG 문자열(paminiSvg)을 주면 풍경 속 빌딩 지붕 위에 앉힌다. 풍경과 같은 좌표에 그려서
 * 화면 폭이 바뀌어도 지붕에서 떨어지지 않는다.
 */
export function Skyline({ variant = 'hero', className = '', perch }: { variant?: 'hero' | 'footer'; className?: string; perch?: string }) {
  const hero = variant === 'hero';
  const near = hero ? NIGHT : 'currentColor';
  return (
    <svg viewBox="0 0 390 120" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden focusable="false" overflow="visible">
      {hero ? (
        <>
          {/* 해: 지평선에 걸린 모닝옐로우 */}
          <circle cx="286" cy="78" r="46" fill={MORNING} opacity="0.16" />
          <circle cx="286" cy="78" r="30" fill={MORNING} opacity="0.9" />
          {/* 먼 빌딩 */}
          <path fill={FAR} opacity="0.55" d="M0 92h14V70h12v22h10V60h16v32h12V76h10v16h18V64h14v28h16V72h12v20h20V58h14v34h14V74h12v18h22V66h14v26h16V78h12v14h24V62h16v30h14V80h10v12h20V120H0z" />
        </>
      ) : null}
      {/* 남산과 탑 */}
      <path fill={near} opacity={hero ? 1 : 0.5} d="M150 100c22-34 44-46 66-46s48 14 74 46z" />
      <path fill={near} opacity={hero ? 1 : 0.5} d="M214.500 54V26h3v28zM211 30h10v9h-10zM212.500 22h7l-1.500 4h-4zM215.300 8h1.400v14h-1.400z" />
      {/* 기와지붕 */}
      <path fill={near} opacity={hero ? 1 : 0.5} d="M8 84c8 0 14-3 18-8h36c4 5 10 8 18 8v3H8zM20 87h48v13H20zM36 70h16l4 6H32z" />
      {/* 가까운 빌딩 */}
      <path fill={near} opacity={hero ? 1 : 0.5} d="M88 100V62h22v38zM114 100V74h18v26zM300 100V52l8-34 8 34v48zM322 100V70h20v30zM346 100V58h24v42zM374 100V78h16v22z" />
      {hero ? <path fill={LAMP} d={windows(92, 68, 3, 3, [0, 2, 4, 7]) + windows(118, 80, 2, 2, [1, 2]) + windows(326, 76, 3, 2, [0, 4, 5]) + windows(350, 64, 3, 4, [1, 3, 6, 8, 11]) + 'M306.500 62h3v4h-3zM306.500 78h3v4h-3z'} /> : null}
      {/* 한강 다리 */}
      <path fill="none" stroke={near} strokeWidth="2.200" opacity={hero ? 1 : 0.5} d="M0 100h390" />
      {hero ? (
        <>
          {/* 한강과 다리, 물에 비친 불빛 */}
          <path fill="#C7CFFC" opacity="0.7" d="M0 101h390v19H0z" />
          <path fill="none" stroke={NIGHT} strokeWidth="1.600" opacity="0.55" d="M20 111h130M20 111v9M46 111v9M72 111v9M98 111v9M124 111v9M150 111v9M20 111a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0a13 6 0 0 1 26 0" />
          <path stroke={MORNING} strokeWidth="2" strokeLinecap="round" opacity="0.7" d="M270 106h32M278 111h18M284 116h8" />
          <path stroke={LAMP} strokeWidth="1.600" strokeLinecap="round" opacity="0.9" d="M176 107h10M200 112h8M352 107h12M330 112h6" />
        </>
      ) : null}
      {perch ? (
        <svg
          x={PERCH.x - (PERCH.footX * PERCH.size) / 120}
          y={PERCH.y - (PERCH.footY * PERCH.size) / 120}
          width={PERCH.size}
          height={PERCH.size}
          viewBox="0 0 120 120"
          overflow="visible"
          dangerouslySetInnerHTML={{ __html: perch.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') }}
        />
      ) : null}
    </svg>
  );
}
