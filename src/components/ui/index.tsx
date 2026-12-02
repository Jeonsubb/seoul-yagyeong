// 서버·클라이언트 어디서나 쓰는 표시용 컴포넌트.
// 문구가 있는 컴포넌트는 t(화면 언어의 번역 함수)를 받을 수 있다. 시민 화면만 넘기고,
// 넘기지 않으면 예전 그대로 한국어다(운영자·거점 관리자·관리자 화면).
//   서버: translator(await getLocale())  ·  클라이언트: useT()
import type { ReactNode } from 'react';
import type { DataStampInfo } from '@/lib/services/queries';
import { SLOT_STATUS_LABEL, type SlotStatusKey } from '@/lib/domain/slot-status';
import type { Locale, Translate } from '@/lib/i18n/config';
import { congestText } from '@/lib/i18n/labels';
import { formatKstShort, quarterLabel } from '@/lib/time';

/** 예시(시드) 데이터 표시. 실제 데이터가 아닌 값에는 반드시 붙인다. */
export function SampleBadge({ className = '', label, t }: { className?: string; label?: string; t?: Translate }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-dashed border-tint/40 px-2 py-0.5 text-[11px] font-semibold leading-none text-ink-600 ${className}`}
      title={t ? t('sample.title') : '실제 운영 정보가 아닌 시연용 예시 데이터입니다'}
    >
      {label ?? (t ? t('sample.badge') : '예시 데이터')}
    </span>
  );
}

const STATUS_STYLE: Record<SlotStatusKey, string> = {
  RECRUITING: 'bg-lamp-400 text-ink-900',
  REVIEWING: 'bg-night-900 text-surface',
  CONFIRMED: 'bg-mint-400 text-ink-900',
  COMPLETED: 'bg-tint/8 text-ink-700',
  SETTLED: 'border border-tint/20 text-ink-600',
  CANCELLED: 'border border-danger/40 text-danger',
};

export function SlotStatusBadge({ status }: { status: SlotStatusKey }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[status]}`}>
      {SLOT_STATUS_LABEL[status]}
    </span>
  );
}

const CONGEST_STYLE: Record<string, string> = {
  여유: 'bg-mint-400/25 text-mint-600 border-transparent',
  보통: 'bg-lamp-300/60 text-lamp-700 border-transparent',
  '약간 붐빔': 'bg-coral-400/25 text-danger border-transparent',
  붐빔: 'bg-coral-400/25 text-danger border-danger/50',
};

/**
 * 실시간 혼잡도. 색과 함께 항상 글자로도 표시한다.
 * level은 서울시 응답의 한국어 값 그대로 받는다(색도 그 값으로 고른다). t를 넘기면 글자만 화면 언어로 옮긴다.
 */
export function CongestBadge({ level, t }: { level: string; t?: Translate }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${CONGEST_STYLE[level] ?? 'border-tint/20 text-ink-700'}`}>
      <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {t ? congestText(level, t) : `혼잡도 ${level}`}
    </span>
  );
}

export function Stars({ value, size = 14, t }: { value: number; size?: number; t?: Translate }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5 align-middle" role="img" aria-label={t ? t('stars.aria', { value }) : `별점 5점 만점에 ${value}점`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden className={i <= full ? 'text-lamp-500' : 'text-ink-200'}>
          <path fill="currentColor" d="m10 1.800 2.500 5.300 5.700.700-4.200 4 1.100 5.700L10 14.700 4.900 17.500 6 11.800 1.800 7.800l5.700-.700z" />
        </svg>
      ))}
    </span>
  );
}

/**
 * 데이터 기준 시각과 출처. 공공데이터를 보여 주는 모든 화면에 한 줄로 붙인다.
 * 인증키 없이 샘플 스냅샷으로 동작 중이면 그 사실을 분명히 적는다.
 * t와 locale을 넘기면 화면 언어로 적는다. 상권(분기) 줄은 한국어 전용 화면에서만 쓰므로 옮기지 않는다.
 */
export function DataStamp({
  stamp,
  show,
  className = '',
  t,
  locale = 'ko',
}: {
  stamp: DataStampInfo;
  show: ('quarterly' | 'realtime')[];
  className?: string;
  t?: Translate;
  locale?: Locale;
}) {
  const parts: string[] = [];
  if (show.includes('quarterly')) {
    parts.push(stamp.quarterly ? `상권 ${quarterLabel(stamp.quarterly.quarter)}${stamp.quarterly.mode === 'SAMPLE' ? '(샘플)' : ''}` : '상권 데이터 수집 전');
  }
  if (show.includes('realtime')) {
    if (t) {
      parts.push(
        stamp.realtime
          ? `${t('data.realtime', { time: formatKstShort(new Date(stamp.realtime.lastSuccessAt), locale) })}${stamp.realtime.mode === 'SAMPLE' ? t('data.realtime.sample') : ''}`
          : t('data.realtime.pending'),
      );
    } else {
      parts.push(
        stamp.realtime ? `실시간 ${formatKstShort(new Date(stamp.realtime.lastSuccessAt))}${stamp.realtime.mode === 'SAMPLE' ? '(샘플, 실시간 아님)' : ''}` : '실시간 데이터 수집 전',
      );
    }
  }
  const sample = (show.includes('quarterly') && stamp.quarterly?.mode === 'SAMPLE') || (show.includes('realtime') && stamp.realtime?.mode === 'SAMPLE');
  return (
    <p className={`print-muted flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-500 ${className}`}>
      {sample ? <SampleBadge label={t ? t('data.sampleBadge') : '샘플 스냅샷'} t={t} /> : null}
      <span className="font-semibold text-ink-600">{t ? t('data.title') : '데이터 기준'}</span>
      <span>{parts.join(' · ')}</span>
      <span>{t ? t('data.source') : '· 출처: 서울 열린데이터광장'}</span>
    </p>
  );
}

/** 뒤로 가기: 알약 모양 버튼에 갈매기표와 돌아갈 화면 이름을 넣는다. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} className="no-print mb-3 inline-flex min-h-11 max-w-full items-center gap-1 rounded-full bg-tint/8 pl-2.5 pr-4 text-[15px] font-semibold text-ink-800 hover:bg-tint/12">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
        <path d="m15 5-7 7 7 7" />
      </svg>
      <span className="truncate">{label}</span>
    </a>
  );
}

export function PageHeader({ title, desc, action, back }: { title: string; desc?: ReactNode; action?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back ? (
        <BackLink href={back.href} label={back.label} />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="print-dark-text text-[26px] font-bold leading-[1.35] text-ink-900">{title}</h1>
          {desc ? <p className="print-muted mt-2 text-[15px] leading-relaxed text-ink-600">{desc}</p> : null}
        </div>
        {action ? <div className="no-print shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}

export function Notice({ tone = 'info', children, className = '' }: { tone?: 'info' | 'warn' | 'sample'; children: ReactNode; className?: string }) {
  const style =
    tone === 'warn'
      ? 'border-danger/25 bg-danger/5 text-danger'
      : tone === 'sample'
        ? 'border-dashed border-tint/30 bg-transparent text-ink-700'
        : 'border-transparent bg-tint/8 text-ink-800';
  return <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${style} ${className}`}>{children}</div>;
}

export function won(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

export function feeLabel(feeType: 'FREE' | 'FEE' | 'SUBSIDY', amount: number): string {
  if (feeType === 'FREE') return '무료';
  return feeType === 'FEE' ? `이용료 ${won(amount)}` : `지원금 ${won(amount)}`;
}
