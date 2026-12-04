// 시민 화면용 콘텐츠(확정 슬롯) 표현. 클라이언트로 넘길 수 있는 직렬화 가능한 형태로 만든다.
// 화면에 그대로 찍는 문구(유형 이름, 날짜, 남은 시간, 추천 이유)는 화면 언어(locale)로 만든다. 넘기지 않으면 한국어다.
// 혼잡도·날씨 값(level, sky, precptType)은 저장된 한국어 값 그대로 두고, 보여 주는 쪽(LiveLine)에서만 옮긴다.

import { CONTENT_TYPE_LABEL, isContentTypeKey, type ContentTypeKey } from '../domain/content-types';
import type { Locale } from '../i18n/config';
import { t } from '../i18n/translate';
import { classifyTonight, startsInLabel, type TonightBucket } from '../domain/tonight';
import { formatKstRange, formatKstShort, kstTimeStr, relativeDayLabel } from '../time';
import type { LiveStatus, PublicEvent } from './queries';
import type { AgeBandKey } from '../domain/fees';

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
  /** 추천 이유의 사전 키. JSON API는 문구 대신 이 키를 돌려준다 */
  recommendKey?: 'event.recommend.quiet' | 'event.recommend.notCrowded' | null;
  /** 추천 연령대. 비어 있으면 전 연령 */
  ages: AgeBandKey[];
}

export function toLiveView(s: LiveStatus | undefined, locale: Locale = 'ko'): LiveView | null {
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
    observedLabel: formatKstShort(s.snapshot.observedAt, locale),
  };
}

export function toEventItem(slot: PublicEvent, now: Date, live: Map<string, LiveStatus>, locale: Locale = 'ko'): EventItem {
  const app = slot.applications[0];
  const typeKey = (app?.contentType ?? slot.allowedTypes[0]) as ContentTypeKey;
  return {
    id: slot.id,
    title: app?.title ?? slot.title,
    typeKey,
    typeLabel: isContentTypeKey(typeKey) ? t(locale, `contentType.${typeKey}`) : CONTENT_TYPE_LABEL[typeKey],
    intro: app?.intro ?? '',
    operatorName: app?.operator.operatorProfile?.displayName ?? app?.operator.name ?? t(locale, 'event.operatorFallback'),
    placeId: slot.place.id,
    placeName: slot.place.name,
    district: slot.place.district,
    lat: slot.place.lat,
    lng: slot.place.lng,
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    rangeLabel: formatKstRange(slot.startAt, slot.endAt, locale),
    dayLabel: relativeDayLabel(now, slot.startAt, locale),
    startTime: kstTimeStr(slot.startAt),
    endTime: kstTimeStr(slot.endAt),
    bucket: classifyTonight(now, slot),
    startsIn: startsInLabel(now, slot.startAt, locale),
    isSample: slot.isSample || slot.place.isSample,
    live: toLiveView(slot.place.hotspotCd ? live.get(slot.place.hotspotCd) : undefined, locale),
    recommended: false,
    recommendReason: null,
    ages: app?.targetAges ?? [],
  };
}

/**
 * "오늘 밤 추천": 오늘 밤(진행 중·곧 시작) 콘텐츠 중, 실제 수집된 실시간 혼잡도가 여유·보통이고
 * 비·눈 소식이 없는 곳을 최대 3개 고른다. 실시간 값이 없으면(샘플·오래된 값) 추천하지 않는다.
 */
export function markRecommended(items: EventItem[], locale: Locale = 'ko'): EventItem[] {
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
    e.recommendKey = e.live!.level === '여유' ? 'event.recommend.quiet' : 'event.recommend.notCrowded';
    e.recommendReason = t(locale, e.recommendKey);
    n += 1;
  }
  return items;
}
