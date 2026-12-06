// 오늘 밤 시간표: 18시부터 다음 날 6시까지의 띠 위에, 지금 시각과 오늘 밤 콘텐츠가 열리는 시간대를 그린다.
// 대회 주제인 "24시간 활력"을 한눈에 보이게 하려는 것이다. 값은 화면에 이미 있는 콘텐츠의 시작·종료 시각뿐이다.
import type { Translate } from '@/lib/i18n/config';
import { addDaysKst, fromKst, kstDateStr, kstTimeStr, nightDayStr } from '@/lib/time';

const TICKS = ['18', '21', '24', '03', '06'];

/** compact는 카드 없이 한 줄로 그린다(첫 화면의 야경 카드 바로 아래): 왼쪽에 "지금 21:30", 오른쪽에 띠와 18·24·06 눈금 */
export function NightTimeline({ events, now, t, compact = false }: { events: { startAt: string; endAt: string; bucket: 'NOW' | 'SOON' | 'WEEK' | null }[]; now: Date; t: Translate; compact?: boolean }) {
  const tonight = events.filter((e) => e.bucket === 'NOW' || e.bucket === 'SOON');

  // 시간표의 구간: 그 밤의 18시부터 다음 날 6시까지.
  // 새벽(6시 전)에는 지난밤 구간을 쓰되, 그 구간에 걸친 콘텐츠가 없으면 오늘 저녁 구간을 미리 보여 준다
  // (첫 화면의 "곧 시작"이 오늘 저녁 콘텐츠를 가리키기 때문이다).
  const windowOf = (day: string) => ({ from: fromKst(day, '18:00')!.getTime(), to: fromKst(addDaysKst(day, 1), '06:00')!.getTime() });
  const barsIn = (w: { from: number; to: number }) => {
    const pos = (ms: number) => Math.max(0, Math.min(100, ((ms - w.from) / (w.to - w.from)) * 100));
    return tonight.map((e) => ({ left: pos(Date.parse(e.startAt)), right: pos(Date.parse(e.endAt)) })).filter((b) => b.right > b.left).sort((a, b) => a.left - b.left);
  };
  let win = windowOf(nightDayStr(now));
  let bars = barsIn(win);
  if (bars.length === 0 && kstDateStr(now) !== nightDayStr(now)) {
    win = windowOf(kstDateStr(now));
    bars = barsIn(win);
  }
  const { from, to } = win;
  // 겹치는 시간대는 하나의 띠로 합친다
  const merged: { left: number; right: number }[] = [];
  for (const b of bars) {
    const last = merged[merged.length - 1];
    if (last && b.left <= last.right) last.right = Math.max(last.right, b.right);
    else merged.push({ ...b });
  }
  const nowIn = now.getTime() >= from && now.getTime() <= to;
  const nowPct = ((now.getTime() - from) / (to - from)) * 100;
  const label = `${t('timeline.title')}. ${nowIn ? t('timeline.nowAt', { time: kstTimeStr(now) }) : t('timeline.beforeNight')} ${t('timeline.count', { n: tonight.length })}`;

  const status = nowIn ? t('timeline.nowAt', { time: kstTimeStr(now) }) : t('timeline.beforeNight');
  const track = (
    <div className="relative h-2.5 rounded-full bg-night-100" aria-hidden>
      {merged.map((b, i) => (
        <span key={i} className="absolute inset-y-0 rounded-full bg-night-700" style={{ left: `${b.left}%`, width: `${Math.max(1.5, b.right - b.left)}%` }} />
      ))}
      {nowIn ? <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-morning shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" style={{ left: `${nowPct}%` }} /> : null}
    </div>
  );

  if (compact) {
    return (
      <div className="mt-4 flex items-start gap-3 px-1" role="img" aria-label={label}>
        <p className="min-w-[70px] text-[13px] font-bold tabular-nums text-ink-800" aria-hidden>
          {status}
        </p>
        <div className="flex-1 pt-1">
          {track}
          <div className="mt-1 flex justify-between text-[11px] font-medium tabular-nums text-ink-600" aria-hidden>
            <span>18</span>
            <span>24</span>
            <span>06</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card mt-3 !py-3.5" role="img" aria-label={label}>
      <div className="flex items-baseline justify-between gap-2" aria-hidden>
        <p className="text-[13px] font-semibold text-ink-800">{t('timeline.title')}</p>
        <p className="text-xs tabular-nums text-ink-600">{nowIn ? t('timeline.nowAt', { time: kstTimeStr(now) }) : t('timeline.beforeNight')}</p>
      </div>
      <div className="relative mt-3 h-2.5 rounded-full bg-night-100" aria-hidden>
        {merged.map((b, i) => (
          <span key={i} className="absolute inset-y-0 rounded-full bg-night-700" style={{ left: `${b.left}%`, width: `${Math.max(1.5, b.right - b.left)}%` }} />
        ))}
        {nowIn ? <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-morning shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" style={{ left: `${nowPct}%` }} /> : null}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] font-medium tabular-nums text-ink-600" aria-hidden>
        {TICKS.map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
    </div>
  );
}
