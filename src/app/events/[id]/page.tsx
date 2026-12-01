import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AbuseReport } from '@/components/AbuseReport';
import { LiveLine } from '@/components/EventCard';
import { FavoriteButton, ShareButton } from '@/components/Favorites';
import { LeafletMap } from '@/components/map/LeafletMap';
import { DataStamp, Notice, SampleBadge, Stars } from '@/components/ui';
import { IconClock, IconPin } from '@/components/ui/icons';
import { prisma } from '@/lib/db';
import { CONTENT_TYPE_LABEL } from '@/lib/domain/content-types';
import { classifyTonight, startsInLabel } from '@/lib/domain/tonight';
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
  const slot = await load(id);
  const app = slot?.applications[0];
  if (!slot || !app) return { title: '콘텐츠를 찾을 수 없어요' };
  const desc = `${slot.place.name} · ${formatKstRange(slot.startAt, slot.endAt)} · ${app.intro}`.slice(0, 150);
  return { title: app.title, description: desc, openGraph: { title: `${app.title} · 밤자리`, description: desc, images: ['/og.png'] } };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slot = await load(id);
  const app = slot?.applications[0];
  if (!slot || !app) notFound();

  const now = new Date();
  const [liveMap, stamp, opRating] = await Promise.all([
    latestSnapshots(slot.place.hotspotCd ? [slot.place.hotspotCd] : [], now),
    getDataStamp(),
    ratingSummary(app.operatorId, 'PLACE_TO_OPERATOR'),
  ]);
  const live = toLiveView(slot.place.hotspotCd ? liveMap.get(slot.place.hotspotCd) : undefined);
  const bucket = classifyTonight(now, slot);
  const ended = slot.endAt.getTime() <= now.getTime();
  const isSample = slot.isSample || slot.place.isSample;
  const operatorName = app.operator.operatorProfile?.displayName ?? app.operator.name;

  return (
    <article>
      <Link href="/" className="-ml-1.5 mb-2 inline-flex min-h-11 items-center gap-1 rounded-md px-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <span aria-hidden>‹</span> 오늘 밤
      </Link>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="chip">{CONTENT_TYPE_LABEL[app.contentType]}</span>
        {bucket === 'NOW' ? <span className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white">진행 중</span> : null}
        {bucket === 'SOON' ? <span className="rounded-full bg-lamp-400 px-2 py-0.5 text-[11px] font-bold text-ink-900">{startsInLabel(now, slot.startAt)}</span> : null}
        {ended ? <span className="chip">종료</span> : null}
        {isSample ? <SampleBadge /> : null}
      </div>
      <h1 className="text-[28px] font-extrabold text-ink-900">{app.title}</h1>
      <p className="mt-1 text-sm text-ink-600">
        {operatorName}
        {opRating.avg != null ? (
          <span className="ml-2 inline-flex items-center gap-1 align-middle">
            <Stars value={opRating.avg} /> <span>{opRating.avg} ({opRating.count})</span>
          </span>
        ) : null}
      </p>

      {isSample ? (
        <Notice tone="sample" className="mt-3">
          예시 콘텐츠예요. 실제 행사가 아니에요.
        </Notice>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FavoriteButton id={slot.id} title={app.title} />
        <ShareButton title={`${app.title} · 밤자리`} text={`${slot.place.name}에서 ${formatKstRange(slot.startAt, slot.endAt)}`} />
      </div>

      <section className="card mt-4 grid gap-2.5" aria-label="일시와 장소">
        <p className="flex items-center gap-2 text-base text-ink-900">
          <IconClock width={18} height={18} className="shrink-0 text-lamp-500" />
          {formatKstRange(slot.startAt, slot.endAt)}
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
          <p className="mb-1.5 text-xs font-semibold text-ink-600">지금 이 근처</p>
          <LiveLine live={live} />
        </div>
      </section>

      <section className="mt-5" aria-labelledby="intro-title">
        <h2 id="intro-title" className="section-title mb-1.5">
          소개
        </h2>
        <p className="whitespace-pre-line text-base leading-relaxed text-ink-800">{app.intro}</p>
        {app.portfolioUrl ? (
          <p className="mt-2 text-sm">
            <a href={app.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="link">
              운영자 포트폴리오<span className="sr-only"> (새 창)</span>
            </a>
          </p>
        ) : null}
      </section>

      <section className="mt-5" aria-labelledby="map-title">
        <h2 id="map-title" className="section-title mb-1.5">
          위치
        </h2>
        <LeafletMap
          ariaLabel={`${slot.place.name} 위치 지도`}
          markers={[{ id: slot.place.id, lat: slot.place.lat, lng: slot.place.lng, title: slot.place.name, lines: [slot.place.address], pin: 'event' }]}
          height={240}
          showLocate
        />
        {slot.place.isSample ? <p className="mt-1.5 text-xs text-ink-500">예시 거점이라 위치는 근사값이에요.</p> : null}
      </section>

      <section className="mt-5" aria-labelledby="rule-title">
        <h2 id="rule-title" className="section-title mb-1.5">
          이용 안내
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-800">
          <li>마감: {slot.place.ruleClosing}</li>
          <li>소음: {slot.place.ruleNoise}</li>
        </ul>
      </section>

      <DataStamp stamp={stamp} show={['realtime']} className="mt-5" />
      <div className="mt-4">
        <AbuseReport targetType="SLOT" targetId={slot.id} />
      </div>
    </article>
  );
}
