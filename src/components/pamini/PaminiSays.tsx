'use client';

// 화면 언어에 맞는 대체 텍스트를 쓰려고 클라이언트 컴포넌트로 둔다(서버 컴포넌트에서 그대로 쓸 수 있다).
import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n/LocaleProvider';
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

/** 야치와 말풍선. 말투는 짧고 친근한 반말 한두 문장으로 쓴다. */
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

/** 빈 화면: 졸린 야치 */
export function PaminiEmpty({ title, children }: { title: string; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="card flex flex-col items-center gap-2 !px-6 !py-10 text-center">
      <Pamini expression="sleepy" size={104} motion="float" label={t('pamini.sleepy')} />
      <p className="text-lg font-semibold text-ink-900">{title}</p>
      {children ? <div className="text-sm text-ink-600">{children}</div> : null}
    </div>
  );
}

/** 오류: 당황한 야치 */
export function PaminiError({ title, children }: { title: string; children?: ReactNode }) {
  const t = useT();
  return (
    <div role="alert" className="card flex flex-col items-center gap-2 !px-6 !py-10 text-center">
      <Pamini expression="surprised" size={104} motion="wiggle" label={t('pamini.surprised')} />
      <p className="text-lg font-semibold text-ink-900">{title}</p>
      {children ? <div className="text-sm text-ink-600">{children}</div> : null}
    </div>
  );
}

/** 로딩: 불빛이 깜빡이는 야치 */
export function PaminiLoading({ text }: { text?: string }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-2 py-14 text-center">
      <Pamini expression="default" glow={2} size={88} motion="blink" />
      <p className="text-sm text-ink-600">{text ?? t('loading.text')}</p>
    </div>
  );
}
