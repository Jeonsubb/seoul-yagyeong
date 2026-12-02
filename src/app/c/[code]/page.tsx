import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { checkinAction } from '@/app/actions/citizen';
import { CheckinForm } from '@/components/forms/CheckinForm';
import { Notice, SampleBadge } from '@/components/ui';
import { IconClock, IconPin } from '@/components/ui/icons';
import { checkinWindow } from '@/lib/domain/outcome';
import { getLocale, t as translate, translator } from '@/lib/i18n';
import { findCheckinTarget } from '@/lib/services/outcomes';
import { formatKstRange } from '@/lib/time';

// QR로만 들어오는 화면이라 검색에 노출하지 않는다.
export async function generateMetadata(): Promise<Metadata> {
  return { title: translate(await getLocale(), 'checkin.title'), robots: { index: false, follow: false } };
}

export default async function CheckinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [target, locale] = await Promise.all([findCheckinTarget(code), getLocale()]);
  const t = translator(locale);
  if (!target) notFound();
  const { slot, sample, title, contentType } = target;
  const win = checkinWindow({ status: slot.status, startAt: slot.startAt, endAt: slot.endAt, sample }, new Date());
  const eventHref = `/events/${slot.id}`;

  return (
    <article>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="chip">{t(`contentType.${contentType}`)}</span>
        {sample ? <SampleBadge t={t} /> : null}
      </div>
      <h1 className="text-[28px] font-extrabold text-ink-900">{title}</h1>
      <p className="mt-2 flex items-center gap-1.5 text-[15px] text-ink-800">
        <IconPin width={16} height={16} aria-hidden /> {slot.place.name} · {slot.place.district}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-[15px] text-ink-800">
        <IconClock width={16} height={16} aria-hidden /> {formatKstRange(slot.startAt, slot.endAt, locale)}
      </p>

      <div className="mt-6">
        {win.ok ? (
          <CheckinForm
            code={code}
            action={checkinAction.bind(null, code)}
            eventHref={eventHref}
            stamp={{ slotId: slot.id, title, placeName: slot.place.name, district: slot.place.district, lat: slot.place.lat, lng: slot.place.lng, sample }}
          />
        ) : (
          <>
            {/* 이유 문구는 판정 코드로 사전에서 찾는다(한국어는 win.reason과 같은 글자다). */}
            <Notice>{t(`checkin.window.${win.code}`)}</Notice>
            <a href={eventHref} className="btn btn-secondary mt-4 w-full">
              {t('common.viewEvent')}
            </a>
          </>
        )}
      </div>
      {sample ? <p className="mt-4 text-xs leading-relaxed text-ink-600">{t('checkin.sampleNote')}</p> : null}
    </article>
  );
}
