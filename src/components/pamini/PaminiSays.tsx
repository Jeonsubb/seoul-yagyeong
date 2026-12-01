import type { ReactNode } from 'react';
import { Pamini, type PaminiMotion } from './Pamini';
import type { PaminiExpression, PaminiGlow } from './svg';

interface Props {
  expression?: PaminiExpression;
  glow?: PaminiGlow;
  motion?: PaminiMotion;
  size?: number;
  children: ReactNode;
  className?: string;
}

/** 파민이와 말풍선. 말투는 짧고 친근한 반말 한두 문장으로 쓴다. */
export function PaminiSays({ expression = 'guide', glow, motion = 'none', size = 72, children, className = '' }: Props) {
  return (
    <div className={`flex items-end gap-2 ${className}`}>
      <Pamini expression={expression} glow={glow} motion={motion} size={size} />
      <div className="bubble relative mb-3 rounded-xl rounded-bl-sm px-4 py-3 text-base text-ink-900">
        {children}
      </div>
    </div>
  );
}

/** 빈 화면: 졸린 파민이 */
export function PaminiEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 !border-dashed !px-6 !py-10 text-center">
      <Pamini expression="sleepy" size={104} motion="float" label="졸고 있는 파민이" />
      <p className="text-lg font-semibold text-ink-900">{title}</p>
      {children ? <div className="text-sm text-ink-600">{children}</div> : null}
    </div>
  );
}

/** 오류: 당황한 파민이 */
export function PaminiError({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-2 !px-6 !py-10 text-center">
      <Pamini expression="surprised" size={104} motion="wiggle" label="당황한 파민이" />
      <p className="text-lg font-semibold text-ink-900">{title}</p>
      {children ? <div className="text-sm text-ink-600">{children}</div> : null}
    </div>
  );
}

/** 로딩: 불빛이 깜빡이는 파민이 */
export function PaminiLoading({ text = '불 켜는 중이야…' }: { text?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-14 text-center">
      <Pamini expression="default" glow={2} size={88} motion="blink" />
      <p className="text-sm text-ink-600">{text}</p>
    </div>
  );
}
