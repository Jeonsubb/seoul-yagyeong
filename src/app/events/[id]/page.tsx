import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AbuseReport } from '@/components/AbuseReport';
import { LiveLine } from '@/components/EventCard';
import { FavoriteButton, ShareButton } from '@/components/Favorites';
import { LeafletMap } from '@/components/map/LeafletMap';
import { NightArt } from '@/components/NightArt';
import { BackLink, DataStamp, Notice, SampleBadge, Stars } from '@/components/ui';
import { IconClock, IconPin } from '@/components/ui/icons';
import { prisma } from '@/lib/db';
import { classifyTonight, startsInLabel } from '@/lib/domain/tonight';
import { getLocale, translator } from '@/lib/i18n';
import { shopsOfPlace } from '@/lib/services/coupons';
import { toLiveView } from '@/lib/services/events';
import { getDataStamp, latestSnapshots, ratingSummary } from '@/lib/services/queries';
import { formatKstRange } from '@/lib/time';

async function load(id: string) {
  return prisma.slot.findFirst({
    where: { id, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, place: { status: 'PUBLISHED' } },
    include: {
      place: true,
      applications: {
        where: { status: 'ACCEPTED' },
        take: 1,
        include: { operator: { select: { id: true, name: true, operatorProfile: true } } },
      },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const [slot, locale] = await Promise.all([load(id), getLocale()]);
  const t = translator(locale);
  const app = slot?.applications[0];
  if (!slot || !app) return { title: t('event.notFoundTitle') };
  const desc = `${slot.place.name} · ${formatKstRange(slot.startAt, slot.endAt, locale)} · ${app.intro}`.slice(0, 150);
  return { title: app.title, description: desc, openGraph: { title: `${app.title} · ${t('brand')}`, description: desc, images: ['/og.png'] } };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [slot, locale] = await Promise.all([load(id), getLocale()]);
  const t = translator(locale);
  const app = slot?.applications[0];
  if (!slot || !app) notFound();

  const now = new Date();
  const [liveMap, stamp, opRating, shops] = await Promise.all([
    latestSnapshots(slot.place.hotspotCd ? [slot.place.hotspotCd] : [], now),
    getDataStamp(),
    ratingSummary(app.operatorId, 'PLACE_TO_OPERATOR'),
    shopsOfPlace(slot.placeId),
  ]);
  const live = toLiveView(slot.place.hotspotCd ? liveMap.get(slot.place.hotspotCd) : undefined, locale);
  const bucket = classifyTonight(now, slot);
  const ended = slot.endAt.getTime() <= now.getTime();
  const isSample = slot.isSample || slot.place.isSample;
  const operatorName = app.operator.operatorProfile?.displayName ?? app.operator.name;
  const when = formatKstRange(slot.startAt, slot.endAt, locale);

  return (
    <article>
      <BackLink href="/" label={t('nav.tonight')} />
      {/* 위쪽 큰 그림: 유형별 밤 풍경(앱의 콘텐츠 상세와 같다). 실제 현장 사진이 아니다 */}
      <NightArt type={app.contentType} className="mb-4 h-[180px] w-full overflow-hidden rounded-[24px]" />
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="chip">{t(`contentType.${app.contentType}`)}</span>
        {bucket === 'NOW' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-night-900 px-2 py-0.5 text-[11px] font-bold text-white">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-morning" />
            {t('bucket.NOW')}
          </span>
        ) : null}
        {bucket === 'SOON' ? <span className="rounded-full bg-lamp-400 px-2 py-0.5 text-[11px] font-bold text-ink-900">{startsInLabel(now, slot.startAt, locale)}</span> : null}
        {ended ? <span className="chip">{t('event.ended')}</span> : null}
        {isSample ? <SampleBadge t={t} /> : null}
        <span className="chip">
          {t('age.target')}: {app.targetAges.length ? app.targetAges.map((a) => t(`age.${a}`)).join(' · ') : t('age.all')}
        </span>
      </div>
      <h1 className="text-[28px] font-extrabold text-ink-900">{app.title}</h1>
      <p className="mt-1 text-sm text-ink-600">
        {operatorName}
        {opRating.avg != null ? (
          <span className="ml-2 inline-flex items-center gap-1 align-middle">
            <Stars value={opRating.avg} t={t} /> <span>{opRating.avg} ({opRating.count})</span>
          </span>
        ) : null}
      </p>

      {isSample ? (
        <Notice tone="sample" className="mt-3">
          {t('event.sampleNotice')}
        </Notice>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FavoriteButton id={slot.id} title={app.title} />
        <ShareButton title={`${app.title} · ${t('brand')}`} text={t('event.shareText', { place: slot.place.name, when })} />
      </div>

      <section className="card mt-4 grid gap-2.5" aria-label={t('event.whenWhereAria')}>
        <p className="flex items-center gap-2 text-base text-ink-900">
          <IconClock width={18} height={18} className="shrink-0 text-lamp-500" />
          {when}
        </p>
        <p className="flex items-start gap-2 text-base text-ink-900">
          <IconPin width={18} height={18} className="mt-0.5 shrink-0 text-lamp-500" />
          <span>
            <Link href={`/places/${slot.place.id}`} className="link font-semibold">
              {slot.place.name}
            </Link>
            <span className="block text-sm text-ink-600">{slot.place.address}</span>
          </span>
        </p>
        <div className="border-t border-tint/10 pt-2.5">
          <p className="mb-1.5 text-xs font-semibold text-ink-600">{t('event.nearbyNow')}</p>
          <LiveLine live={live} />
        </div>
      </section>

      <section className="mt-5" aria-labelledby="intro-title">
        <h2 id="intro-title" className="section-title mb-1.5">
          {t('event.intro')}
        </h2>
        <p className="whitespace-pre-line text-base leading-relaxed text-ink-800">{app.intro}</p>
        {app.portfolioUrl ? (
          <p className="mt-2 text-sm">
            <a href={app.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="link">
              {t('event.portfolio')}
              <span className="sr-only">{t('common.newWindow')}</span>
            </a>
          </p>
        ) : null}
      </section>

      <section className="mt-5" aria-labelledby="map-title">
        <h2 id="map-title" className="section-title mb-1.5">
          {t('event.location')}
        </h2>
        <LeafletMap
          ariaLabel={t('event.mapAria', { place: slot.place.name })}
          markers={[{ id: slot.place.id, lat: slot.place.lat, lng: slot.place.lng, title: slot.place.name, lines: [slot.place.address], pin: 'event' }]}
          height={240}
          showLocate
        />
        {slot.place.isSample ? <p className="mt-1.5 text-xs text-ink-500">{t('event.sampleLocation')}</p> : null}
      </section>

      <section className="mt-5" aria-labelledby="rule-title">
        <h2 id="rule-title" className="section-title mb-1.5">
          {t('event.rules')}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-800">
          <li>{t('event.rule.closing', { text: slot.place.ruleClosing })}</li>
          <li>{t('event.rule.noise', { text: slot.place.ruleNoise })}</li>
          {slot.rainPlan ? <li>{t(`rain.${slot.rainPlan}`)}</li> : null}
        </ul>
      </section>

      {/* 근처 가게: 앱에서 현장 QR로 도장을 찍으면 이 가운데 한 곳의 쿠폰으로 바꿔 쓸 수 있다 */}
      {shops.length ? (
        <section className="mt-5" aria-labelledby="shop-title">
          <h2 id="shop-title" className="section-title mb-1.5">
            {t('shop.title')} <span className="text-base font-bold tabular-nums text-ink-500">{shops.length}</span>
          </h2>
          <ul className="grid gap-2">
            {shops.map((sh) => (
              <li key={sh.id} className="rounded-2xl bg-tint/5 px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-[15px] font-bold text-ink-900">
                  <span className="truncate">{sh.name}</span>
                  {sh.isSample ? <SampleBadge label={t('sample.short')} /> : null}
                </p>
                <p className="truncate text-[13px] text-ink-600">{[t(`shop.cat.${sh.category}`), sh.address].filter(Boolean).join(' · ')}</p>
                <p className="mt-0.5 text-[13px] font-bold text-night-700">
                  {t('shop.coupon')} · {sh.benefit}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <DataStamp stamp={stamp} show={['realtime']} className="mt-5" t={t} locale={locale} />
      <div className="mt-4">
        <AbuseReport targetType="SLOT" targetId={slot.id} />
      </div>
    </article>
  );
}
