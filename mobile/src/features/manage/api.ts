// 호스트 API (docs/api.md의 "6. 호스트", "7. 공통"). 응답 타입과 요청 함수를 한곳에 둔다.
// 화면은 여기의 함수만 부른다. 바꾸는 요청은 성공하면 관련 조회 캐시를 무효로 만든다.
import type { ContentTypeKey } from '@shared/domain/content-types';
import type { FeeTypeKey } from '@shared/domain/fees';
import type { CumulativeSummary, MerchantReactionKey, RunSummary } from '@shared/domain/outcome';
import type { ShopCategoryKey } from '@shared/domain/coupon';
import type { PlaceCategoryKey } from '@shared/domain/place-categories';
import type { AttendanceState, RainPlanKey, WeatherAlert } from '@shared/domain/run-safety';
import type { SlotStatusKey } from '@shared/domain/slot-status';
import type { VerificationKindKey, VerificationStatusKey } from '@shared/domain/verification';
import { api, apiUrl, ApiError, getAuthToken } from '@/api/client';
import { queryClient } from '@/api/query';

// ── 공통 객체 ──

export interface Slot {
  id: string;
  placeId: string;
  title: string;
  status: SlotStatusKey;
  startAt: string;
  endAt: string;
  applyDeadline: string;
  allowedTypes: ContentTypeKey[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: FeeTypeKey;
  amount: number;
  sharePct: number | null;
  platformFeePct: number | null;
  note: string | null;
  /** 비·눈이 올 때의 계획. 정하지 않은 옛 슬롯은 null */
  rainPlan: RainPlanKey | null;
  cancelReason: string | null;
  isSample: boolean;
  /** slot.isSample || place.isSample. "예시 데이터" 표시는 이 값을 기준으로 한다 */
  sample: boolean;
}

export interface SlotWithCount extends Slot {
  applicantCount: number;
}

export interface PlaceRules {
  noise: string;
  closing: string;
  cleanliness: string;
  etc: string | null;
}

export interface VerificationState {
  id: string;
  status: VerificationStatusKey;
  reviewNote: string | null;
  note: string | null;
  hasFile: boolean;
  isSample: boolean;
}

export type Verifications = Partial<Record<VerificationKindKey, VerificationState>>;

export interface Rating {
  avg: number | null;
  count: number;
}

export interface RevenueSplitRecord {
  salesAmount: number;
  salesReportedAt: string;
  placeSharePct: number;
  platformFeePct: number;
  placeShareAmount: number;
  platformFeeAmount: number;
  operatorNet: number;
}

export interface Settlement {
  status: 'NOT_REQUIRED' | 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  feeType: FeeTypeKey;
  amount: number;
  method: string;
  memo: string | null;
  settledAt: string | null;
  revenueSplit: RevenueSplitRecord | null;
}

// ── 호스트 홈(지금 할 일, 내 거점) ──

export type TodoTask = 'REVIEW_APPLICANTS' | 'REVIEW_AND_SETTLE' | 'SETTLE';

export interface TodoItem {
  slotId: string;
  title: string;
  status: SlotStatusKey;
  startAt: string;
  endAt: string;
  isSample: boolean;
  sample: boolean;
  placeName: string;
  task: TodoTask;
  applicantCount: number;
}

export interface PlaceSummary {
  id: string;
  kind: 'HUB' | 'PRIVATE_SPACE';
  category: PlaceCategoryKey;
  status: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  name: string;
  district: string;
  address: string;
  isSample: boolean;
  slotCount: number;
  slotCounts: Record<SlotStatusKey, number>;
}

export interface TonightRun {
  slotId: string;
  title: string;
  status: SlotStatusKey;
  startAt: string;
  endAt: string;
  placeId: string;
  placeName: string;
  checkins: number;
  sample: boolean;
  /** 확정된 셀러의 출석 상태 */
  attendance: AttendanceState | null;
  weatherAlert: WeatherAlert | null;
  rainPlan: RainPlanKey | null;
}

/** 오늘 밤 내 자리의 운영(그 밤 18시부터 다음 날 6시까지). hourly는 from부터 1시간씩 12칸의 방문 확인 수 */
export interface TonightRuns {
  from: string;
  to: string;
  checkins: number;
  hourly: number[];
  sample: boolean;
  slots: TonightRun[];
  /** 오늘 밤 운영이 없을 때 다음 확정 일정 */
  next: { slotId: string; title: string; startAt: string; endAt: string; placeName: string; sample: boolean; attendance: AttendanceState | null; weatherAlert: WeatherAlert | null; rainPlan: RainPlanKey | null } | null;
}

export interface ManageHomeData {
  kind: 'HUB' | 'PRIVATE_SPACE';
  accountStatus: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  canCreatePlace: boolean;
  todo: TodoItem[];
  tonight: TonightRuns;
  places: PlaceSummary[];
}

// ── 거점 ──

export interface PlacePhoto {
  id: string;
  /** 서버 주소를 뺀 경로(/uploads/….webp) */
  url: string;
  alt: string;
}

export interface ManagedPlace {
  id: string;
  kind: 'HUB' | 'PRIVATE_SPACE';
  category: PlaceCategoryKey;
  status: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  name: string;
  description: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  rules: PlaceRules;
  /** 현장 비상 연락처 */
  emergencyContact: string | null;
  permitBasis: string | null;
  kitchenReady: boolean;
  kitchenNote: string | null;
  trdarCd: string | null;
  hotspotCd: string | null;
  isSample: boolean;
  photos: PlacePhoto[];
}

/** 참여 상점(호스트가 보는 모양): 사용 확인 번호와 발급·사용 쿠폰 수가 함께 온다 */
export interface ManagedShop {
  id: string;
  name: string;
  category: ShopCategoryKey;
  benefit: string;
  address: string | null;
  isSample: boolean;
  pin: string;
  active: boolean;
  issued: number;
  redeemed: number;
}

export interface ShopInput {
  name: string;
  category: ShopCategoryKey;
  benefit: string;
  address: string | null;
  pin: string;
  active?: boolean;
}

export interface PlaceDetailData {
  place: ManagedPlace;
  verifications: Verifications;
  /** 참여 상점: 도장을 쿠폰으로 바꿔 주는 골목 가게 */
  shops: ManagedShop[];
  slots: SlotWithCount[];
}

/** 등록·수정 요청 본문. 일부만 보낼 수 없다 */
export interface PlaceInput {
  name: string;
  description: string;
  address: string;
  district: string;
  lat: number | string;
  lng: number | string;
  ruleNoise: string;
  ruleClosing: string;
  ruleCleanliness: string;
  ruleEtc: string | null;
  /** 현장 비상 연락처. 확정된 셀러에게만 보인다 */
  emergencyContact: string | null;
  category: PlaceCategoryKey;
  permitBasis: string;
  kitchenReady: boolean;
  kitchenNote: string | null;
}

/** 슬롯 등록 요청 본문. 날짜와 시각은 한국 시각 기준의 문자열이다 */
export interface SlotInput {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedTypes: ContentTypeKey[];
  areaSqm: number | string;
  hasPower: boolean;
  hasWater: boolean;
  feeType: FeeTypeKey;
  amount?: number | string;
  sharePct?: number | string;
  deadlineDate: string;
  deadlineTime: string;
  note: string | null;
  /** 비·눈이 올 때의 계획 */
  rainPlan: RainPlanKey;
}

// ── 슬롯 심사 ──

export interface Application {
  id: string;
  slotId: string;
  status: 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
  contentType: ContentTypeKey;
  title: string;
  intro: string;
  plan: string;
  portfolioUrl: string | null;
  targetAges: string[];
  decidedAt: string | null;
  decisionNote: string | null;
  reconfirmedAt: string | null;
  arrivedAt: string | null;
  noShowAt: string | null;
  isSample: boolean;
  createdAt: string;
}

export interface Candidate extends Application {
  operatorId: string;
  operatorName: string;
  operatorBio: string | null;
  rating: Rating;
  verified: { business: boolean; food: boolean };
  /** 지난 운영의 누적 성과. 모집중·심사중일 때만 있다 */
  history: CumulativeSummary | null;
  /** 출석 기록: 끝난 운영 수와 그 가운데 노쇼 수 */
  reliability: { runs: number; noShows: number };
}

export interface ReviewRecord {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  isSample: boolean;
  createdAt: string;
}

export type SlotEventKey = 'CLOSE_RECRUITING' | 'REOPEN' | 'COMPLETE' | 'CANCEL';

export interface OutcomeRecord {
  headcount: number | null;
  merchantReaction: MerchantReactionKey | null;
  complaintCount: number | null;
  updatedAt?: string;
}

export interface ManageSlotData {
  slot: Slot;
  place: { id: string; name: string; district: string; address: string; isSample: boolean; rules: PlaceRules; rulesText: string };
  availableEvents: SlotEventKey[];
  overlapCount: number;
  canAccept: boolean;
  candidates: Candidate[];
  accepted: Candidate | null;
  /** 확정된 셀러의 출석 상태와, 지금 노쇼로 기록할 수 있는지 */
  attendance: { state: AttendanceState; canMarkNoShow: boolean } | null;
  /** 운영 시간에 걸친 비·눈·한파 예보 */
  weatherAlert: WeatherAlert | null;
  others: Candidate[];
  agreements: { userName: string; role: string; agreedAt: string }[];
  agreementText: string | null;
  checkin: { code: string; url: string; count: number } | null;
  runSummary: RunSummary | null;
  /** 이 슬롯의 방문 확인으로 발급한 골목 상점 쿠폰 수와 사용한 수 */
  coupons: { issued: number; redeemed: number };
  outcome: OutcomeRecord | null;
  canRecordOutcome: boolean;
  reviews: { mine: ReviewRecord | null; theirs: ReviewRecord | null; canWrite: boolean };
  settlement: Settlement | null;
  awaitingSalesReport: boolean;
  canSettle: boolean;
}

// ── 효과 리포트 ──

export interface NightlyStat {
  date: string;
  /** 0=일요일 */
  dow: number;
  samples: number;
  avgPop: number;
  peakPop: number;
  avgPayCnt: number | null;
  avgPayAmt: number | null;
  operated: boolean;
}

export interface GroupStat {
  days: number;
  avgPop: number | null;
  avgPayCnt: number | null;
  avgPayAmt: number | null;
}

export interface DataStamp {
  quarterly: { mode: 'LIVE' | 'SAMPLE'; quarter: string; fetchedAt: string } | null;
  realtime: { mode: 'LIVE' | 'SAMPLE'; lastSuccessAt: string; ok: number; failed: number } | null;
}

export type ReportDays = 14 | 28 | 56;

export interface ReportData {
  place: { id: string; name: string; isSample: boolean; hotspotCd: string | null; trdarCd: string | null };
  days: number;
  since: string;
  until: string;
  /** true면 nightly와 comparison은 실제 값이 아니다(시연용 합성 시계열) */
  demo: boolean;
  hotspot: { areaCd: string; name: string } | null;
  snapshotCounts: { live: number; demo: number };
  nightly: NightlyStat[];
  comparison: {
    op: GroupStat;
    nonOp: GroupStat;
    diffPct: { pop: number | null; payCnt: number | null; payAmt: number | null };
    sameDowPopDiffPct: number | null;
    sameDowPairs: number;
    caveats: string[];
  };
  enough: boolean;
  minDaysForClaim: number;
  /** 서울 생활인구(행정동별)로 본 운영일과 비운영일. 연결된 상권이 없거나 받아 둔 값이 없으면 null */
  livingPop: {
    dong: { code: string; name: string; gu: string };
    source: 'LIVE' | 'SAMPLE';
    lastDate: string | null;
    nightly: { date: string; dow: number; samples: number; avgPop: number; peakPop: number; share2030: number | null; operated: boolean }[];
    comparison: ReportData['comparison'];
    enough: boolean;
    share2030: { op: number | null; nonOp: number | null };
  } | null;
  runs: {
    slotId: string;
    title: string;
    contentType: ContentTypeKey | null;
    operatorName: string | null;
    status: SlotStatusKey;
    startAt: string;
    endAt: string;
    isSample: boolean;
    sample: boolean;
    summary: RunSummary | null;
  }[];
  byType: { contentType: ContentTypeKey; summary: CumulativeSummary }[];
  quarterly: {
    quarter: string;
    areaName: string;
    gu: string;
    dong: string;
    areaSqm: number;
    nightPop: number;
    totalPop: number;
    nightSales: number;
    totalSales: number;
  } | null;
  dataStamp: DataStamp;
}

// ── 알림, 설정값 ──

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  /** 웹 화면의 경로. 앱은 type과 이 값으로 이동할 화면을 고른다 */
  href: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsData {
  unread: number;
  items: NotificationItem[];
}

export interface Meta {
  flags: { privateSpaces: boolean; foodContent: boolean };
  districts: string[];
  fees: { platformFeePct: number; maxPlaceSharePct: number; defaultPlaceSharePct: number };
  upload: { maxBytes: number; maxPhotosPerPlace: number };
}

// ── 조회 ── useQuery의 queryKey와 queryFn을 함께 돌려준다

type Signal = { signal?: AbortSignal };

export const manageKeys = {
  home: ['manage', 'home'] as const,
  place: (id: string) => ['manage', 'place', id] as const,
  slot: (id: string) => ['manage', 'slot', id] as const,
  report: (id: string, days: number, demo: boolean) => ['manage', 'report', id, days, demo] as const,
  notifications: ['notifications'] as const,
  meta: ['meta'] as const,
};

export const homeQuery = () => ({
  queryKey: manageKeys.home,
  queryFn: ({ signal }: Signal) => api.get<ManageHomeData>('/manage/home', { signal }),
});

export const placeQuery = (id: string) => ({
  queryKey: manageKeys.place(id),
  queryFn: ({ signal }: Signal) => api.get<PlaceDetailData>(`/manage/places/${id}`, { signal }),
});

export const slotQuery = (id: string) => ({
  queryKey: manageKeys.slot(id),
  queryFn: ({ signal }: Signal) => api.get<ManageSlotData>(`/manage/slots/${id}`, { signal }),
});

export const reportQuery = (id: string, days: ReportDays, demo: boolean) => ({
  queryKey: manageKeys.report(id, days, demo),
  queryFn: ({ signal }: Signal) => api.get<ReportData>(`/manage/places/${id}/report`, { signal, query: { days, demo: demo ? 1 : undefined } }),
});

export const notificationsQuery = () => ({
  queryKey: manageKeys.notifications,
  queryFn: ({ signal }: Signal) => api.get<NotificationsData>('/notifications', { signal }),
});

export const metaQuery = () => ({
  queryKey: manageKeys.meta,
  queryFn: ({ signal }: Signal) => api.get<Meta>('/meta', { signal }),
  staleTime: 5 * 60_000,
});

// ── 바꾸는 요청 ──

/** 관리 화면의 조회 캐시를 모두 무효로 만든다(홈의 할 일, 거점의 슬롯 목록, 심사 화면, 알림 수). */
function refreshManage() {
  return Promise.all([queryClient.invalidateQueries({ queryKey: ['manage'] }), queryClient.invalidateQueries({ queryKey: manageKeys.notifications })]);
}

export async function createPlace(input: PlaceInput) {
  const res = await api.post<{ id: string; trdarCd: string | null; hotspotCd: string | null }>('/manage/places', input);
  await refreshManage();
  return res;
}

export async function updatePlace(id: string, input: PlaceInput) {
  const res = await api.put<{ id: string; trdarCd: string | null; hotspotCd: string | null }>(`/manage/places/${id}`, input);
  await refreshManage();
  return res;
}

export async function createSlot(placeId: string, input: SlotInput) {
  const res = await api.post<Slot>(`/manage/places/${placeId}/slots`, input);
  await refreshManage();
  return res;
}

export async function createShop(placeId: string, input: ShopInput) {
  const res = await api.post<ManagedShop>(`/manage/places/${placeId}/shops`, input);
  await refreshManage();
  return res;
}

export async function updateShop(shopId: string, input: ShopInput) {
  const res = await api.put<ManagedShop>(`/manage/shops/${shopId}`, input);
  await refreshManage();
  return res;
}

/** 확정된 셀러를 노쇼로 기록하거나 기록을 지운다 */
export async function sendNoShow(slotId: string, noShow: boolean) {
  const res = await api.post<{ noShowAt: string | null }>(`/manage/slots/${slotId}/no-show`, { noShow });
  await refreshManage();
  return res;
}

export async function sendSlotEvent(slotId: string, event: SlotEventKey, reason?: string) {
  const res = await api.post<{ id: string; status: SlotStatusKey }>(`/manage/slots/${slotId}/events`, { event, reason: reason?.trim() || null });
  await refreshManage();
  return res;
}

export async function decideApplication(applicationId: string, decision: 'accept' | 'reject', opts: { agreeRules?: boolean; note?: string } = {}) {
  const res = await api.post<{ id: string; slotId: string; status: string }>(`/manage/applications/${applicationId}/decision`, {
    decision,
    agreeRules: opts.agreeRules === true,
    note: opts.note?.trim() || null,
  });
  await refreshManage();
  return res;
}

export async function saveOutcome(slotId: string, input: { headcount: number | null; merchantReaction: MerchantReactionKey | null; complaintCount: number | null }) {
  const res = await api.put<{ slotId: string; headcount: number | null; merchantReaction: MerchantReactionKey | null; complaintCount: number | null }>(
    `/manage/slots/${slotId}/outcome`,
    input,
  );
  await refreshManage();
  return res;
}

export async function writeReview(slotId: string, rating: number, comment: string) {
  const res = await api.post<{ slotId: string }>(`/manage/slots/${slotId}/reviews`, { rating, comment });
  await refreshManage();
  return res;
}

export async function settleSlot(slotId: string, memo?: string) {
  const res = await api.post<{ id: string; status: SlotStatusKey }>(`/manage/slots/${slotId}/settle`, { memo: memo?.trim() || null });
  await refreshManage();
  return res;
}

export async function markAllNotificationsRead() {
  const res = await api.post<{ updated: number }>('/notifications/read');
  await queryClient.invalidateQueries({ queryKey: manageKeys.notifications });
  return res;
}

// ── 사진과 서류 (multipart) ──

/** 기기에서 고른 그림 파일 */
export interface PickedImage {
  uri: string;
  name: string;
  type: string;
  /** 바이트. 모르면 null */
  size: number | null;
}

/**
 * 기기의 파일을 Blob으로 읽는다.
 * 이 앱의 fetch는 expo/fetch이고(Expo SDK 58의 기본값), React Native식 파일 항목({ uri, name, type })을 받지 않는다
 * (expo/src/winter/fetch/convertFormData.ts: "uri is not supported"). 그대로 넣으면 요청을 만들다가 오류가 나고
 * API 클라이언트가 그것을 통신 오류로 바꿔 버린다. 그래서 파일을 먼저 Blob으로 읽어 표준 방식(append(name, blob, filename))으로 넣는다.
 */
function readFileAsBlob(file: PickedImage): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    const fail = () => reject(new ApiError('invalid', 0, 'Cannot read the picked file'));
    const xhr = new XMLHttpRequest();
    xhr.responseType = 'blob';
    xhr.onload = () => {
      const blob = xhr.response as Blob | null;
      if (!blob || blob.size === 0) return fail();
      // 서버가 형식을 알 수 있게 고른 파일의 MIME 형식을 붙인다
      resolve(blob.type === file.type ? blob : new Blob([blob], { type: file.type }));
    };
    xhr.onerror = fail;
    xhr.open('GET', file.uri);
    xhr.send();
  });
}

async function appendFile(fd: FormData, field: string, file: PickedImage) {
  fd.append(field, await readFileAsBlob(file), file.name);
}

export async function uploadPlacePhoto(placeId: string, file: PickedImage, alt: string) {
  const fd = new FormData();
  await appendFile(fd, 'file', file);
  fd.append('alt', alt.trim());
  const res = await api.post<PlacePhoto>(`/manage/places/${placeId}/photos`, fd, { timeoutMs: 60_000 });
  await queryClient.invalidateQueries({ queryKey: manageKeys.place(placeId) });
  return res;
}

export async function deletePlacePhoto(photoId: string) {
  const res = await api.delete<{ placeId: string }>(`/manage/photos/${photoId}`);
  await queryClient.invalidateQueries({ queryKey: manageKeys.place(res.placeId) });
  return res;
}

export async function uploadVerification(kind: VerificationKindKey, placeId: string, file: PickedImage, note: string) {
  const fd = new FormData();
  fd.append('kind', kind);
  fd.append('placeId', placeId);
  await appendFile(fd, 'file', file);
  if (note.trim()) fd.append('note', note.trim());
  const res = await api.post<{ id: string; kind: VerificationKindKey; status: VerificationStatusKey }>('/verifications', fd, { timeoutMs: 60_000 });
  await queryClient.invalidateQueries({ queryKey: manageKeys.place(placeId) });
  return res;
}

/**
 * 서류 이미지를 받아 data: 주소로 돌려준다. 이 경로는 Authorization 헤더가 있어야 해서 Image에 주소만 넘길 수 없다.
 * 받은 이미지는 메모리에만 두고 기기에 저장하지 않는다(docs/api.md).
 */
export async function fetchVerificationImage(verificationId: string): Promise<string> {
  const token = getAuthToken();
  let res: Response;
  try {
    res = await fetch(apiUrl(`/verifications/${verificationId}/file`), { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
  } catch {
    throw new ApiError('network', 0, 'Network request failed');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
    const message = typeof body?.message === 'string' ? body.message : null;
    throw new ApiError('http', res.status, message ?? `HTTP ${res.status}`, { hasServerMessage: message !== null });
  }
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new ApiError('invalid', res.status, 'Unexpected response')));
    reader.onerror = () => reject(new ApiError('invalid', res.status, 'Unexpected response'));
    reader.readAsDataURL(blob);
  });
}
