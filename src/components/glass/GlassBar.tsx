'use client';

// 화면 위에 떠 있는 유리 바(상단 바, 탭 바). liquid-glass-react로 뒤 화면을 굴절·흐림 처리한다.
// 유리는 조작 계층(떠 있는 바)에만 쓰고 본문에는 쓰지 않는다(DESIGN.md).
// 굴절은 Chromium 계열에서만 보이고, Safari·Firefox에서는 같은 자리에서 흐림과 채도 효과만 보인다.
import LiquidGlass from 'liquid-glass-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** 바의 폭: 본문 폭(520px)에서 좌우 여백을 뺀 값 */
const WIDTH = 'min(496px, calc(100vw - 24px))';

interface Props {
  edge: 'top' | 'bottom';
  /** 바의 높이(px) */
  height: number;
  radius: number;
  children: ReactNode;
}

export function GlassBar({ edge, height, radius, children }: Props) {
  // 라이브러리가 그릴 때 브라우저 정보를 읽으므로, 서버와 첫 그리기에서는 같은 모양의 CSS 유리를 쓴다.
  const [mounted, setMounted] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => setMounted(true), []);

  // 밝은 바탕 보정. 라이브러리의 필터는 빨강·초록·파랑 층을 따로 굴절시킨 뒤 합쳐 색수차를 만드는데,
  // 이 합성이 밝은 바탕에서는 유리 전체를 회색으로 어둡게 만든다(어두운 사진 위를 전제로 한 설계다).
  // 마지막 합성 단계의 입력을 한 번만 굴절시킨 결과로 바꿔, 굴절은 유지하고 색 분리만 건너뛴다.
  // React는 값이 바뀌지 않은 속성을 다시 쓰지 않으므로 이 보정은 다시 그려져도 유지된다.
  useEffect(() => {
    if (!mounted) return;
    const last = layer.current?.querySelector('filter')?.lastElementChild;
    last?.setAttribute('in', 'RED_DISPLACED');
    last?.setAttribute('in2', 'RED_DISPLACED');
  }, [mounted]);

  // 라이브러리는 요소의 중심을 top·left에 맞춘다. 화면 가장자리와 안전 영역에서 높이의 절반만큼 떨어뜨린다.
  const center = edge === 'top' ? `calc(max(env(safe-area-inset-top), 8px) + ${height / 2}px)` : `calc(100% - max(env(safe-area-inset-bottom), 12px) - ${height / 2}px)`;
  const inner = (
    <div className="lg-content" style={{ width: WIDTH, height }}>
      {children}
    </div>
  );

  return (
    <div ref={layer} className={`lg-layer lg-layer--${edge} pointer-events-none fixed inset-0 z-[1100]`}>
      {mounted ? (
        <LiquidGlass
          className="lg-glass pointer-events-auto"
          style={{ position: 'absolute', top: center, left: '50%' }}
          padding="0"
          cornerRadius={radius}
          elasticity={0}
          displacementScale={44}
          blurAmount={0.12}
          saturation={180}
          aberrationIntensity={1}
        >
          {inner}
        </LiquidGlass>
      ) : (
        <div className="lg-fallback pointer-events-auto absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: center, borderRadius: radius }}>
          {inner}
        </div>
      )}
    </div>
  );
}
