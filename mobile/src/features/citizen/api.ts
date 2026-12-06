// 시민 화면이 부르는 API의 응답 모양과 조회 훅. 필드 이름은 docs/api.md의 "시민" 절과 같다.
import type { ContentTypeKey } from '@shared/domain/content-types';
import type { AgeBandKey } from '@shared/domain/fees';
import type { NextActionKey, VisitReasonKey } from '@shared/domain/outcome';
import type { RainPlanKey, WeatherAlert } from '@shared/domain/run-safety';
import type { ScoreBand, ScoreCategory } from '@shared/domain/score';
import type { TonightBucket } from '@shared/domain/tonight';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';

/** 실시간 혼잡도·날씨. level·sky·precptType은 서울시 응답의 한국어 값 그대로다 */
export interface Live {
  hotspotName: string;
  level: string;
  popMin: number | null;
  popMax: number | null;
  temp: number | null;
  sky: string | null;
  precptType: string | null;
  pcpMsg: string | null;
  /** LIVE 실제 수집값, SAMPLE 저장된 샘플 스냅샷 */
  source: 'LIVE' | 'SAMPLE';
  /** 오래됐거나 샘플이라 실시간으로 볼 수 없다 */
  stale: boolean;
  observedAt: string;
}

export interface EventPlace {
  id: string;
  name: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  isSample: boolean;
}

export interface EventItem {
  id: string;
  title: string;
  typeKey: ContentTypeKey;
  intro: string;
  operatorName: string;
  ages: AgeBandKey[];
  startAt: string;
  endAt: string;
  status: string;
  bucket: TonightBucket | null;
  isSample: boolean;
  /** 화면의 "예시 데이터" 표시는 이 값을 기준으로 한다 */
  sample: boolean;
  place: EventPlace;
  live: Live | null;
  recommended: boolean;
  recommendReasonKey: 'event.recommend.quiet' | 'event.recommend.notCrowded' | null;
}

export interface HeadWeather {
  temp: number | null;
  sky: string | null;
  precptType: string | null;
  source: 'LIVE' | 'SAMPLE';
  stale: boolean;
  observedAt: string;
}

export interface EventsResponse {
  now: string;
  counts: Record<TonightBucket, number>;
  weather: HeadWeather | null;
  events: EventItem[];
}

export interface PlaceRules {
  noise: string;
  closing: string;
  cleanliness: string;
  etc: string | null;
}

export interface EventDetail {
  id: string;
  title: string;
  typeKey: ContentTypeKey;
  intro: string;
  portfolioUrl: string | null;
  ages: AgeBandKey[];
  startAt: string;
  endAt: string;
  status: string;
  bucket: TonightBucket | null;
  ended: boolean;
  isSample: boolean;
  sample: boolean;
  operatorId: string;
  operatorName: string;
  operatorRating: { avg: number | null; count: number };
  place: EventPlace & { rules: PlaceRules };
  live: Live | null;
  /** 이 거점의 참여 상점: 도장을 이 가운데 한 곳의 쿠폰으로 바꿀 수 있다 */
  shops: Shop[];
  /** 비·눈이 올 때의 계획. 정하지 않았으면 null */
  rainPlan: RainPlanKey | null;
  /** 운영 시간에 걸친 비·눈·한파 예보(실제 수집 예보가 있을 때만) */
  weatherAlert: WeatherAlert | null;
}

export interface PlaceDetail {
  id: string;
  kind: string;
  category: string;
  name: string;
  organization: string | null;
  description: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  isSample: boolean;
  photos: { id: string; url: string; alt: string | null }[];
  rules: PlaceRules;
  live: Live | null;
  nightScore: { trdarCd: string; score: number; band: ScoreBand } | null;
  rating: { recentAvg: number | null; recentCount: number; ownerAvg: number | null; ownerCount: number };
  reviews: { id: string; rating: number; comment: string; authorName: string; createdAt: string; isSample: boolean }[];
}

export type CheckinClosedCode = 'CANCELLED' | 'NOT_CONFIRMED' | 'TOO_EARLY' | 'CLOSED';

export interface CheckinTarget {
  slotId: string;
  title: string;
  typeKey: ContentTypeKey;
  startAt: string;
  endAt: string;
  status: string;
  isSample: boolean;
  sample: boolean;
  place: { name: string; district: string; lat: number; lng: number; isSample: boolean };
  open: boolean;
  closedCode: CheckinClosedCode | null;
  /** 방문 확인 뒤에 쿠폰으로 바꿀 수 있는 참여 상점 */
  shops: Shop[];
}

export type ShopCategoryKey = 'FOOD' | 'CAFE' | 'BAR' | 'GOODS' | 'ETC';

/** 참여 상점: 상인회가 등록한 기존 골목 가게와 쿠폰 혜택 */
export interface Shop {
  id: string;
  name: string;
  category: ShopCategoryKey;
  benefit: string;
  address: string | null;
  isSample: boolean;
}

/** 골목 상점 쿠폰. state: ACTIVE 쓸 수 있음, REDEEMED 사용함, EXPIRED 기한이 지남 */
export interface Coupon {
  code: string;
  state: 'ACTIVE' | 'REDEEMED' | 'EXPIRED';
  benefit: string;
  shop: { id: string; name: string; category: ShopCategoryKey; address: string | null };
  placeName: string;
  issuedAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  sample: boolean;
}

export function useCoupon(code: string) {
  return useQuery({
    queryKey: ['coupon', code],
    queryFn: ({ signal }) => api.get<Coupon>(`/coupons/${encodeURIComponent(code)}`, { signal, auth: false }),
    enabled: !!code,
  });
}

export interface CheckinAnswers {
  reason: VisitReasonKey | null;
  nextAction: NextActionKey | null;
}

export type NextEvent = EventItem & { distanceM: number; walkMin: number };

export interface TrailNext {
  from: { slotId: string; title: string; placeName: string; lat: number; lng: number };
  near: NextEvent[];
  far: NextEvent[];
  later: NextEvent[];
}

export interface DistrictRow {
  district: string;
  checkins: number;
  runs: number;
  topPlace: string;
}

export interface TrailBoard {
  days: number;
  /** true면 실제 운영의 집계가 없어 예시 운영의 집계를 보여 주는 것이다 */
  sample: boolean;
  board: DistrictRow[];
}

export interface ScorePoint {
  trdarCd: string;
  name: string;
  gu: string;
  type: string;
  lat: number;
  lng: number;
  areaSqm: number;
  radiusM: number;
  score: number;
  band: ScoreBand;
  weak: boolean;
}

export interface ScoreList {
  category: ScoreCategory;
  gu: string | null;
  includeWeak: boolean;
  rankedCount: number;
  top: ScorePoint[];
  points: ScorePoint[];
}

export interface ScoreComponents {
  demand: { pct: number; nightPop: number; totalPop: number; densityPerHa: number; nightPopShare: number };
  supply: { pct: number; per10k: number; stores: number; nightStores: number };
  gap: { pct: number; diff: number; nightSalesShare: number | null };
  shortage: number;
  base: number;
  live: { adj: number; applied: boolean; samples: number; distanceM: number; hotspotCd: string; hotspotName: string; congestIdx: number | null; cmrclIdx: number | null } | null;
  topNightIndustries: { name: string; nightShare: number; nightAmount: number }[];
  flags: { noSales: boolean; lowSample: boolean };
}

export interface ScoreArea {
  trdarCd: string;
  name: string;
  gu: string;
  dong: string;
  type: string;
  lat: number;
  lng: number;
  areaSqm: number;
  radiusM: number;
}

export type ScoreDetail =
  | { area: ScoreArea; category: ScoreCategory; scored: false }
  | {
      area: ScoreArea;
      category: ScoreCategory;
      scored: true;
      score: number;
      baseScore: number;
      liveAdj: number;
      band: ScoreBand;
      quarter: string;
      computedAt: string;
      components: ScoreComponents;
      hourly: { bands: string[]; popSharePct: (number | null)[]; salesSharePct: (number | null)[] } | null;
      formula: { weightSupply: number; weightGap: number; liveMinSamples: number };
    };

export interface DataStampInfo {
  quarterly: { mode: 'LIVE' | 'SAMPLE'; quarter: string; fetchedAt: string } | null;
  realtime: { mode: 'LIVE' | 'SAMPLE'; lastSuccessAt: string } | null;
  scores: { quarter: string; computedAt: string } | null;
}

export interface Meta {
  serverTime: string;
  dataStamp: DataStampInfo;
}

// ── 조회 훅 ── 쿼리 키의 첫 칸은 자원 이름이다(api/query.ts의 규칙).

export function useEvents() {
  return useQuery({
    queryKey: ['events'],
    queryFn: ({ signal }) => api.get<EventsResponse>('/events', { signal, auth: false }),
    // 진행 중·곧 시작이 시각에 따라 바뀌므로 화면에 머무는 동안 1분마다 다시 받는다
    refetchInterval: 60_000,
  });
}

export function useEventsByIds(ids: string[]) {
  const key = ids.slice(0, 50).join(',');
  return useQuery({
    queryKey: ['events', 'ids', key],
    queryFn: ({ signal }) => api.get<{ now: string; events: EventItem[] }>('/events', { signal, auth: false, query: { ids: key } }),
    enabled: key.length > 0,
    // 찜을 하나 풀 때 목록이 비었다가 다시 채워지지 않게 이전 결과를 잠깐 유지한다
    placeholderData: (prev) => prev,
  });
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: ({ signal }) => api.get<EventDetail>(`/events/${encodeURIComponent(id)}`, { signal, auth: false }),
    enabled: !!id,
  });
}

export function usePlace(id: string) {
  return useQuery({
    queryKey: ['place', id],
    queryFn: ({ signal }) => api.get<PlaceDetail>(`/places/${encodeURIComponent(id)}`, { signal, auth: false }),
    enabled: !!id,
  });
}

export function useCheckinTarget(code: string) {
  return useQuery({
    queryKey: ['checkin', code],
    queryFn: ({ signal }) => api.get<CheckinTarget>(`/checkins/${encodeURIComponent(code)}`, { signal, auth: false }),
    enabled: !!code,
    staleTime: 0,
  });
}

export function useTrailNext(from: string | null) {
  return useQuery({
    queryKey: ['trail', 'next', from],
    queryFn: ({ signal }) => api.get<TrailNext>('/trail/next', { signal, auth: false, query: { from } }),
    enabled: !!from,
  });
}

export function useTrailBoard() {
  return useQuery({
    queryKey: ['trail', 'board'],
    queryFn: ({ signal }) => api.get<TrailBoard>('/trail/board', { signal, auth: false }),
  });
}

export function useScoreList(params: { gu: string; category: ScoreCategory; includeWeak: boolean }) {
  return useQuery({
    queryKey: ['score', params],
    queryFn: ({ signal }) =>
      api.get<ScoreList>('/score', { signal, auth: false, query: { gu: params.gu, category: params.category, all: params.includeWeak ? 1 : undefined } }),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });
}

export function useScoreDetail(trdarCd: string, category: ScoreCategory) {
  return useQuery({
    queryKey: ['score', 'detail', trdarCd, category],
    queryFn: ({ signal }) => api.get<ScoreDetail>(`/score/${encodeURIComponent(trdarCd)}`, { signal, auth: false, query: { category } }),
    enabled: !!trdarCd,
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: ({ signal }) => api.get<Meta>('/meta', { signal, auth: false }),
    staleTime: 60_000,
  });
}

// ── 서울의 다른 밤(서울시 공공데이터의 문화행사·야경명소). 이 플랫폼의 일정이 아니다 ──

export type OutsideSourceKey = 'CULTURE_EVENT' | 'NIGHT_VIEW';

export interface OutsideItem {
  id: string;
  source: OutsideSourceKey;
  /** 원문 분류(콘서트, 전시/미술, 공원/광장 …). 원문 그대로라 한국어다 */
  category: string;
  title: string;
  placeName: string;
  district: string | null;
  lat: number;
  lng: number;
  startDate: string | null;
  endDate: string | null;
  /** 운영·공연 시간 원문 */
  timeText: string;
  isFree: boolean | null;
  imageUrl: string | null;
  /** 원문 안내 페이지 */
  url: string | null;
  sample: boolean;
}

export interface OutsideStamp {
  lastSuccessAt: string;
  mode: 'LIVE' | 'SAMPLE';
}

export interface OutsideFeed {
  day: string;
  stamp: OutsideStamp | null;
  events: OutsideItem[];
  spots: OutsideItem[];
}

export interface OutsideDetail extends OutsideItem {
  address: string | null;
  feeText: string | null;
  description: string | null;
  transit: string | null;
  fetchedAt: string;
  sourceInfo: { service: string; dataset: string; label: string; origin: string };
  stamp: OutsideStamp | null;
}

export function useOutside() {
  return useQuery({
    queryKey: ['outside'],
    queryFn: ({ signal }) => api.get<OutsideFeed>('/outside', { signal, auth: false }),
    staleTime: 10 * 60_000,
  });
}

export function useOutsideItem(id: string) {
  return useQuery({
    queryKey: ['outside', id],
    queryFn: ({ signal }) => api.get<OutsideDetail>(`/outside/${encodeURIComponent(id)}`, { signal, auth: false }),
    enabled: !!id,
  });
}
