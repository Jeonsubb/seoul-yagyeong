// 셀러(코드의 operator) 화면이 쓰는 API(docs/api.md의 "5. 셀러", "7. 공통")와 그 응답 모양.
// 필드 이름은 문서와 실제 응답을 그대로 따른다. 시각은 ISO 문자열이고 화면에서 Date로 바꿔 쓴다.
import type { ContentTypeKey } from '@shared/domain/content-types';
import type { AgeBandKey, FeeTypeKey } from '@shared/domain/fees';
import type { CumulativeSummary } from '@shared/domain/outcome';
import type { PlaceCategoryKey } from '@shared/domain/place-categories';
import type { AttendanceState, RainPlanKey, WeatherAlert } from '@shared/domain/run-safety';
import type { SlotStatusKey } from '@shared/domain/slot-status';
import type { VerificationKindKey, VerificationStatusKey } from '@shared/domain/verification';
import type { SessionUser } from '@/api/auth';
import { ApiError, api, apiUrl, getAuthToken } from '@/api/client';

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
  /** FEE·SUBSIDY의 금액(원). 그 밖에는 0 */
  amount: number;
  /** REVENUE_SHARE일 때 거점 몫(%) */
  sharePct: number | null;
  /** REVENUE_SHARE일 때 플랫폼 수수료(%) */
  platformFeePct: number | null;
  note: string | null;
  /** 비·눈이 올 때의 계획. 정하지 않은 옛 슬롯은 null */
  rainPlan: RainPlanKey | null;
  cancelReason: string | null;
  depositAmount: number | null;
  isSample: boolean;
  /** slot.isSample || place.isSample. "예시" 표시는 이 값을 기준으로 한다 */
  sample: boolean;
}

export type ApplicationStatus = 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface Application {
  id: string;
  slotId: string;
  status: ApplicationStatus;
  contentType: ContentTypeKey;
  title: string;
  intro: string;
  plan: string;
  portfolioUrl: string | null;
  targetAges: AgeBandKey[];
  decidedAt: string | null;
  decisionNote: string | null;
  /** 출석 기록: 참석 확인, 현장 도착 확인, 호스트가 남긴 노쇼 표시 */
  reconfirmedAt: string | null;
  arrivedAt: string | null;
  noShowAt: string | null;
  isSample: boolean;
  createdAt: string;
}

/** 확정된 셀러의 출석: 지금 상태, 도착 확인 때 점검할 항목, 현장 비상 연락처 */
export interface Attendance {
  state: AttendanceState;
  safetyItems: string[];
  emergencyContact: string | null;
}

export type { AttendanceState, RainPlanKey, WeatherAlert };

/** 출석을 남긴다: RECONFIRM 참석 확인, ARRIVE 현장 도착 확인(안전 점검을 마쳤을 때) */
export function postAttendance(slotId: string, action: 'RECONFIRM' | 'ARRIVE'): Promise<{ reconfirmedAt?: string; arrivedAt?: string }> {
  return api.post(`/operator/slots/${encodeURIComponent(slotId)}/attendance`, action === 'ARRIVE' ? { action, safetyChecked: true } : { action });
}

export interface RevenueSplit {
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
  /** 수익 배분에서 매출을 신고한 뒤에만 있다 */
  revenueSplit: RevenueSplit | null;
}

// ── 설정값 ──

export interface Meta {
  flags: { privateSpaces: boolean; foodContent: boolean };
  contentTypes: { key: ContentTypeKey; enabled: boolean }[];
  placeCategories: { key: PlaceCategoryKey; kind: 'HUB' | 'PRIVATE_SPACE'; enabled: boolean }[];
  ageBands: AgeBandKey[];
  districts: string[];
  fees: { platformFeePct: number; maxPlaceSharePct: number; defaultPlaceSharePct: number };
  upload: { maxBytes: number; maxPhotosPerPlace: number };
}

export const metaQuery = {
  queryKey: ['meta'] as const,
  queryFn: ({ signal }: { signal?: AbortSignal }) => api.get<Meta>('/meta', { signal }),
  staleTime: 10 * 60_000,
};

// ── 자리 찾기 ──

export interface SlotFilters {
  type: ContentTypeKey | '';
  gu: string;
  from: string;
  to: string;
  fee: FeeTypeKey | '';
  cat: PlaceCategoryKey | '';
}

export const NO_FILTERS: SlotFilters = { type: '', gu: '', from: '', to: '', fee: '', cat: '' };

export interface SlotListItem extends Slot {
  applicantCount: number;
  place: { id: string; name: string; district: string; category: PlaceCategoryKey; isSample: boolean };
}

export interface SlotListResponse {
  filters: { [K in keyof SlotFilters]: string | null };
  slots: SlotListItem[];
}

export function fetchSlots(filters: SlotFilters, signal?: AbortSignal): Promise<SlotListResponse> {
  return api.get<SlotListResponse>('/slots', { query: { ...filters }, signal });
}

export interface SlotDetail {
  slot: Slot & { applicantCount: number; allowedTypesEnabled: ContentTypeKey[] };
  place: {
    id: string;
    kind: 'HUB' | 'PRIVATE_SPACE';
    category: PlaceCategoryKey;
    name: string;
    district: string;
    address: string;
    lat: number;
    lng: number;
    isSample: boolean;
    permitBasis: string | null;
    permitVerified: boolean;
    rules: { noise: string; closing: string; cleanliness: string; etc: string | null };
  };
  terms: { rulesText: string; extraTerms: string | null };
  viewer: { loggedIn: boolean; hasProfile: boolean; portfolioUrl: string | null };
  myApplication: Application | null;
  /** 운영 시간에 걸친 비·눈·한파 예보. 확정됐고 24시간 안에 시작하는 슬롯에만 있다 */
  weatherAlert: WeatherAlert | null;
  /** 내가 확정된 셀러일 때의 출석. 그 밖에는 null */
  attendance: Attendance | null;
  canApply: boolean;
  cannotApplyReason: string | null;
}

export function fetchSlot(id: string, signal?: AbortSignal): Promise<SlotDetail> {
  return api.get<SlotDetail>(`/slots/${encodeURIComponent(id)}`, { signal });
}

export interface ApplyInput {
  contentType: ContentTypeKey | '';
  title: string;
  intro: string;
  plan: string;
  portfolioUrl: string;
  targetAges: AgeBandKey[];
  agreeRules: boolean;
}

export function applyToSlot(slotId: string, input: ApplyInput): Promise<Application> {
  return api.post<Application>(`/slots/${encodeURIComponent(slotId)}/applications`, {
    ...input,
    title: input.title.trim(),
    portfolioUrl: input.portfolioUrl.trim() || null,
  });
}

export function withdrawApplication(applicationId: string): Promise<{ id: string; status: ApplicationStatus }> {
  return api.post(`/applications/${encodeURIComponent(applicationId)}/withdraw`);
}

// ── 홈(내 활동) ──

export interface OperatorProfile {
  displayName: string;
  bio: string;
  contentTypes: ContentTypeKey[];
  region: string | null;
  portfolioUrl: string | null;
  isSample: boolean;
}

export interface Rating {
  avg: number | null;
  count: number;
}

/** 지원서에 슬롯과 정산을 붙인 것 */
export interface ApplicationItem extends Application {
  canWithdraw: boolean;
  /** 확정된 일정의 출석. 확정되지 않은 지원서는 null */
  attendance: Attendance | null;
  weatherAlert: WeatherAlert | null;
  slot: Slot;
  place: { id: string; name: string; district: string; isSample: boolean };
  settlement: Settlement | null;
  reviewed: boolean;
}

export interface ReceivedReview {
  id: string;
  slotId: string;
  rating: number;
  comment: string;
  createdAt: string;
  isSample: boolean;
  placeName: string;
  slotTitle: string;
}

export interface OperatorHomeData {
  profile: OperatorProfile | null;
  rating: Rating;
  outcome: { sample: boolean; summary: CumulativeSummary };
  upcoming: ApplicationItem[];
  toReportSales: ApplicationItem[];
  toReview: ApplicationItem[];
  applications: { pending: ApplicationItem[]; past: ApplicationItem[] };
  receivedReviews: ReceivedReview[];
}

export const operatorHomeKey = ['operator', 'home'] as const;

export function fetchOperatorHome(signal?: AbortSignal): Promise<OperatorHomeData> {
  return api.get<OperatorHomeData>('/operator/home', { signal });
}

export interface SalesResult {
  sales: number;
  placeShare: number;
  platformFee: number;
  operatorNet: number;
}

export function reportSales(slotId: string, salesAmount: number): Promise<SalesResult> {
  return api.post<SalesResult>(`/operator/slots/${encodeURIComponent(slotId)}/sales`, { salesAmount });
}

export function reviewPlace(slotId: string, rating: number, comment: string): Promise<{ slotId: string }> {
  return api.post(`/slots/${encodeURIComponent(slotId)}/reviews`, { rating, comment: comment.trim() });
}

// ── 프로필과 서류 ──

export interface VerificationState {
  id: string;
  status: VerificationStatusKey;
  reviewNote: string | null;
  note: string | null;
  hasFile: boolean;
  isSample: boolean;
}

export interface MeData {
  user: SessionUser;
  operatorProfile: (OperatorProfile & { rating: Rating }) | null;
  verifications: Partial<Record<VerificationKindKey, VerificationState>>;
  unreadNotifications: number;
}

export const meKey = ['me'] as const;

export function fetchMeData(signal?: AbortSignal): Promise<MeData> {
  return api.get<MeData>('/me', { signal });
}

export interface ProfileInput {
  displayName: string;
  bio: string;
  contentTypes: ContentTypeKey[];
  region: string;
  portfolioUrl: string;
}

export function saveProfile(input: ProfileInput): Promise<OperatorProfile> {
  return api.put<OperatorProfile>('/operator/profile', {
    displayName: input.displayName.trim(),
    bio: input.bio.trim(),
    contentTypes: input.contentTypes,
    region: input.region || null,
    portfolioUrl: input.portfolioUrl.trim() || null,
  });
}

/** 기기에서 고른 사진 */
export interface PickedImage {
  uri: string;
  name: string;
  /** image/jpeg | image/png | image/webp */
  type: string;
  size: number | null;
}

export interface VerificationUploadResult {
  id: string;
  kind: VerificationKindKey;
  status: VerificationStatusKey;
  placeId: string | null;
  note: string | null;
  isSample: boolean;
}

/**
 * 기기의 파일(file://…)을 Blob으로 읽는다.
 * Expo SDK 58의 fetch(expo/fetch)는 React Native식 파일 조각({ uri, name, type })을 multipart로 보내지 못하고
 * 문자열과 Blob만 보낸다. 그래서 파일을 먼저 Blob으로 읽어서 FormData에 넣는다. XMLHttpRequest는 기기의 파일을 읽을 수 있다.
 */
function readFileAsBlob(uri: string, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.responseType = 'blob';
    xhr.onload = () => {
      const blob = xhr.response as Blob | null;
      if (!blob || blob.size === 0) return reject(new ApiError('invalid', 0, 'Empty file'));
      // 서버가 조각의 Content-Type으로 형식을 확인하므로 종류를 맞춰 둔다
      resolve(blob.type === type ? blob : new Blob([blob], { type }));
    };
    xhr.onerror = () => reject(new ApiError('invalid', 0, 'Cannot read file'));
    xhr.open('GET', uri);
    xhr.send();
  });
}

/** 서류 사진을 multipart로 올린다. 다시 올리면 그 건이 새 파일로 바뀌고 확인 대기로 돌아간다. */
export async function uploadVerification(kind: VerificationKindKey, image: PickedImage, note: string): Promise<VerificationUploadResult> {
  const file = await readFileAsBlob(image.uri, image.type);
  const fd = new FormData();
  fd.append('kind', kind);
  (fd as unknown as { append(name: string, value: Blob, fileName: string): void }).append('file', file, image.name);
  if (note.trim()) fd.append('note', note.trim());
  return api.post<VerificationUploadResult>('/verifications', fd, { timeoutMs: 60_000 });
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read failed')));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * 올린 서류 이미지를 받아 화면에 그릴 수 있는 주소(data:)로 돌려준다.
 * 이 경로는 Authorization 헤더가 있어야 하고 봉투 없이 이미지 바이트를 준다. 이미지 컴포넌트에 주소만 넘길 수 없어서 직접 받는다.
 * 받은 이미지는 메모리에만 두고 기기에 저장하지 않는다(docs/api.md).
 */
export async function fetchVerificationImage(id: string, signal?: AbortSignal): Promise<string> {
  const token = getAuthToken();
  let res: Response;
  try {
    res = await fetch(apiUrl(`/verifications/${encodeURIComponent(id)}/file`), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError('network', 0, 'Network request failed');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
    const message = body && typeof body.message === 'string' ? body.message : null;
    throw new ApiError('http', res.status, message ?? `HTTP ${res.status}`, { hasServerMessage: message !== null });
  }
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) throw new ApiError('invalid', res.status, 'Unexpected response');
  const uri = await blobToDataUri(await res.blob());
  // 일부 환경은 blob의 종류를 비워 둔다. 그러면 data: 주소에 종류가 빠져 그림이 나오지 않는다
  return uri.startsWith('data:image/') ? uri : uri.replace(/^data:[^;,]*/, `data:${type.split(';')[0]}`);
}
