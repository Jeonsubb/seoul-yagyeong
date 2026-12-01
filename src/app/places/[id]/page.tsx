import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AbuseReport } from '@/components/AbuseReport';
import { LiveLine } from '@/components/EventCard';
import { LeafletMap } from '@/components/map/LeafletMap';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { ScoreLamp } from '@/components/ScoreLamp';
import { SlotCard } from '@/components/SlotCard';
import { DataStamp, Notice, PageHeader, SampleBadge, Stars } from '@/components/ui';
import { prisma } from '@/lib/db';
import { getFlags } from '@/lib/flags';
import { toLiveView } from '@/lib/services/events';
import { getDataStamp, latestSnapshots, ratingSummary } from '@/lib/services/queries';
import { formatKstDate } from '@/lib/time';
import Link from 'next/link';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const p = await prisma.place.findUnique({ where: { id }, select: { name: true, description: true } });
  return p ? { title: p.name, description: p.description.slice(0, 140) } : { title: '자리를 찾을 수 없어요' };
}

export default async function PlacePage({ params }: { params: Params }) {
  const { id } = await params;
  const flags = getFlags();
  const now = new Date();
  const place = await prisma.place.findUnique({
    where: { id },
    include: {
      photos: { orderBy: { sortOrder: 'asc' } },
      owner: { select: { organization: true } },
      slots: {
        where: { status: 'RECRUITING', applyDeadline: { gt: now } },
        orderBy: { startAt: 'asc' },
        take: 10,
        include: { _count: { select: { applications: true } } },
      },
    },
  });
  if (!place || place.status !== 'PUBLISHED' || (place.kind === 'PRIVATE_SPACE' && !flags.privateSpaces)) notFound();

  const [liveMap, stamp, rating, reviews, score] = await Promise.all([
    latestSnapshots(place.hotspotCd ? [place.hotspotCd] : [], now),
    getDataStamp(),
    ratingSummary(place.ownerId, 'OPERATOR_TO_PLACE'),
    prisma.review.findMany({
      where: { direction: 'OPERATOR_TO_PLACE', slot: { placeId: id } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { author: { select: { operatorProfile: { select: { displayName: true } }, name: true } } },
    }),
    place.trdarCd ? prisma.nightScore.findUnique({ where: { trdarCd_category: { trdarCd: place.trdarCd, category: 'ALL' } } }) : null,
  ]);
  const live = toLiveView(place.hotspotCd ? liveMap.get(place.hotspotCd) : undefined);
  const placeRating = reviews.length ? Math.round((reviews.reduce((t, r) => t + r.rating, 0) / reviews.length) * 10) / 10 : null;

  return (
    <>
      <PageHeader title={place.name} desc={`${place.district} · ${place.owner.organization ?? '거점 관리자'}`} back={{ href: '/slots', label: '자리 찾기' }} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {place.isSample ? <SampleBadge /> : null}
        {placeRating != null ? (
          <span className="inline-flex items-center gap-1 text-sm text-ink-700">
            <Stars value={placeRating} /> {placeRating} <span className="text-ink-500">(최근 리뷰 {reviews.length}개 · 관리자 전체 평균 {rating.avg ?? '-'})</span>
          </span>
        ) : null}
      </div>
      {place.isSample ? (
        <Notice tone="sample" className="mb-3">
          이름만 실제 거점이에요. 소개·규칙·일정·위치는 시연용 예시예요.
        </Notice>
      ) : null}

      {place.photos.length ? (
        <ul className="mb-4 flex snap-x gap-2 overflow-x-auto pb-1" aria-label="거점 사진">
          {place.photos.map((ph) => (
            <li key={ph.id} className="shrink-0 snap-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/uploads/${ph.fileName}`} alt={ph.alt} className="h-44 w-64 rounded-lg border border-tint/10 object-cover" loading="lazy" />
            </li>
          ))}
        </ul>
      ) : null}

      <p className="whitespace-pre-line text-base leading-relaxed text-ink-800">{place.description}</p>
      <p className="mt-2 text-sm text-ink-600">{place.address}</p>

      <section className="card mt-4 grid gap-3" aria-label="이 거점의 데이터">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink-600">지금 이 근처</p>
          <LiveLine live={live} />
        </div>
        {score && place.trdarCd ? (
          <div className="flex items-center justify-between gap-3 border-t border-tint/10 pt-3">
            <div>
              <p className="text-xs font-semibold text-ink-600">야간 입지 점수</p>
              <Link href={`/score/${place.trdarCd}`} className="link text-sm">
                근거 보기
              </Link>
            </div>
            <ScoreLamp score={score.score} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="rules-title" className="mt-6">
        <h2 id="rules-title" className="section-title mb-2">
          운영 규칙
        </h2>
        <dl className="card grid gap-3 text-sm">
          <div>
            <dt className="font-semibold text-accent">소음</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-800">{place.ruleNoise}</dd>
          </div>
          <div>
            <dt className="font-semibold text-accent">마감 시간</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-800">{place.ruleClosing}</dd>
          </div>
          <div>
            <dt className="font-semibold text-accent">청결·원상복구</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-800">{place.ruleCleanliness}</dd>
          </div>
          {place.ruleEtc ? (
            <div>
              <dt className="font-semibold text-accent">기타</dt>
              <dd className="mt-0.5 leading-relaxed text-ink-800">{place.ruleEtc}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section aria-labelledby="open-title" className="mt-6">
        <h2 id="open-title" className="section-title mb-2">
          모집 중인 자리
        </h2>
        {place.slots.length === 0 ? (
          <PaminiEmpty title="지금 모집 중인 자리가 없어요" />
        ) : (
          <ul className="grid gap-3">
            {place.slots.map((s) => (
              <li key={s.id}>
                <SlotCard slot={{ ...s, place: { name: place.name, district: place.district, isSample: place.isSample }, applicantCount: s._count.applications }} href={`/slots/${s.id}`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="map-title" className="mt-6">
        <h2 id="map-title" className="section-title mb-2">
          위치
        </h2>
        <LeafletMap ariaLabel={`${place.name} 위치 지도`} markers={[{ id: place.id, lat: place.lat, lng: place.lng, title: place.name, lines: [place.address], pin: 'place' }]} height={240} />
      </section>

      {reviews.length ? (
        <section aria-labelledby="rv-title" className="mt-6">
          <h2 id="rv-title" className="section-title mb-2">
            운영자들의 리뷰
          </h2>
          <ul className="grid gap-2">
            {reviews.map((r) => (
              <li key={r.id} className="card !py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Stars value={r.rating} />
                  <span className="font-semibold text-ink-900">{r.author.operatorProfile?.displayName ?? r.author.name}</span>
                  <span className="text-xs text-ink-500">{formatKstDate(r.createdAt)}</span>
                  {r.isSample ? <SampleBadge /> : null}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-800">{r.comment}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <DataStamp stamp={stamp} show={['quarterly', 'realtime']} className="mt-6" />
      <div className="mt-4">
        <AbuseReport targetType="PLACE" targetId={place.id} />
      </div>
    </>
  );
}
