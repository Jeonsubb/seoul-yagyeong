// 시민 화면용 콘텐츠(확정 슬롯) 표현. 클라이언트로 넘길 수 있는 직렬화 가능한 형태로 만든다.

import { CONTENT_TYPE_LABEL, type ContentTypeKey } from '../domain/content-types';
import { classifyTonight, startsInLabel, type TonightBucket } from '../domain/tonight';
import { formatKstRange, formatKstShort, kstTimeStr, relativeDayLabel } from '../time';
import type { LiveStatus, PublicEvent } from './queries';

export interface LiveView {
  hotspotName: string;
  level: string;
  popMin: number;
  popMax: number;
  temp: number | null;
  sky: string | null;
  pcpMsg: string | null;
  precptType: string | null;
  /** LIVE: 실제 수집값, SAMPLE: 저장된 샘플 스냅샷(실시간 아님) */
  source: 'LIVE' | 'SAMPLE';
  stale: boolean;
  observedLabel: string;
}

export interface EventItem {
  id: string;
  title: string;
  typeKey: ContentTypeKey;
  typeLabel: string;
  intro: string;
  operatorName: string;
  placeId: string;
  placeName: string;
  district: string;
  lat: number;
  lng: number;
  startAt: string;
  endAt: string;
  rangeLabel: string;
  /** 카드의 시각 블록용: "오늘" / "내일" / "12.3 목" */
  dayLabel: string;
  startTime: string;
  endTime: string;
  bucket: TonightBucket | null;
  startsIn: string;
  isSample: boolean;
  live: LiveView | null;
  recommended: boolean;
  recommendReason: string | null;
}

export function toLiveView(s: LiveStatus | undefined): LiveView | null {
  if (!s) return null;
  return {
    hotspotName: s.hotspotName,
    level: s.snapshot.congestLevel,
    popMin: s.snapshot.popMin,
    popMax: s.snapshot.popMax,
    temp: s.snapshot.temp,
    sky: s.snapshot.skyStatus,
    pcpMsg: s.snapshot.pcpMsg,
    precptType: s.snapshot.precptType,
    source: s.source,
    stale: s.stale,
    observedLabel: formatKstShort(s.snapshot.observedAt),
  };
}

export function toEventItem(slot: PublicEvent, now: Date, live: Map<string, LiveStatus>): EventItem {
  const app = slot.applications[0];
  const typeKey = (app?.contentType ?? slot.allowedTypes[0]) as ContentTypeKey;
  return {
    id: slot.id,
    title: app?.title ?? slot.title,
    typeKey,
    typeLabel: CONTENT_TYPE_LABEL[typeKey],
    intro: app?.intro ?? '',
    operatorName: app?.operator.operatorProfile?.displayName ?? app?.operator.name ?? '운영자',
    placeId: slot.place.id,
    placeName: slot.place.name,
    district: slot.place.district,
    lat: slot.place.lat,
    lng: slot.place.lng,
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    rangeLabel: formatKstRange(slot.startAt, slot.endAt),
    dayLabel: relativeDayLabel(now, slot.startAt),
    startTime: kstTimeStr(slot.startAt),
    endTime: kstTimeStr(slot.endAt),
    bucket: classifyTonight(now, slot),
    startsIn: startsInLabel(now, slot.startAt),
    isSample: slot.isSample || slot.place.isSample,
    live: toLiveView(slot.place.hotspotCd ? live.get(slot.place.hotspotCd) : undefined),
    recommended: false,
    recommendReason: null,
  };
}

/**
 * "오늘 밤 추천": 오늘 밤(진행 중·곧 시작) 콘텐츠 중, 실제 수집된 실시간 혼잡도가 여유·보통이고
 * 비·눈 소식이 없는 곳을 최대 3개 고른다. 실시간 값이 없으면(샘플·오래된 값) 추천하지 않는다.
 */
export function markRecommended(items: EventItem[]): EventItem[] {
  const candidates = items.filter(
    (e) =>
      (e.bucket === 'NOW' || e.bucket === 'SOON') &&
      e.live &&
      e.live.source === 'LIVE' &&
      !e.live.stale &&
      (e.live.level === '여유' || e.live.level === '보통') &&
      (!e.live.precptType || e.live.precptType === '없음'),
  );
  const seenPlace = new Set<string>();
  let n = 0;
  for (const e of candidates) {
    if (n >= 3) break;
    if (seenPlace.has(e.placeId)) continue;
    seenPlace.add(e.placeId);
    e.recommended = true;
    e.recommendReason = e.live!.level === '여유' ? '지금 한산해!' : '붐비지 않아!';
    n += 1;
  }
  return items;
}
