import { paminiSvg, type PaminiExpression, type PaminiGlow } from './svg';

export type PaminiMotion = 'none' | 'bounce' | 'blink' | 'float' | 'wiggle' | 'cheer';

interface Props {
  expression?: PaminiExpression;
  glow?: PaminiGlow;
  size?: number;
  /** 가벼운 CSS 애니메이션. '동작 줄이기' 설정에서는 자동으로 멈춘다. */
  motion?: PaminiMotion;
  /** 대체 텍스트. 비우면 장식 이미지로 처리한다. */
  label?: string;
  simple?: boolean;
  className?: string;
}

/** 파민이 캐릭터. 표정·불빛·크기·동작을 props로 바꾼다. */
export function Pamini({ expression = 'default', glow, size = 96, motion = 'none', label, simple, className = '' }: Props) {
  // SVG 문자열은 내부 상수로만 만들어지므로(사용자 입력 없음) 그대로 넣어도 안전하다.
  const svg = paminiSvg({ expression, glow, simple: simple ?? size <= 24 });
  return (
    <span
      className={`pamini pamini--${motion} inline-block shrink-0 align-middle ${className}`}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
