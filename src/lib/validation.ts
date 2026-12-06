// 서버 측 입력값 검증 스키마 (zod). 모든 서버 액션은 이 스키마를 거친다.

import { z } from 'zod';
import { DISTRICTS } from './districts';
import { CONTENT_TYPES } from './domain/content-types';
import { isInSeoulBounds } from './geo';
import { MAX_PLACE_SHARE_PCT } from './domain/fees';

const CONTENT_KEYS = CONTENT_TYPES.map((c) => c.key) as [string, ...string[]];
const contentType = z.enum(['PERFORMANCE', 'CLASS', 'EXHIBITION', 'GOODS', 'EXPERIENCE', 'FOOD', 'TOUR']);

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min <= 1 ? `${label}을(를) 입력해 주세요.` : `${label}은(는) ${min}자 이상 적어 주세요.`)
    .max(max, `${label}은(는) ${max}자 이하로 적어 주세요.`);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}은(는) ${max}자 이하로 적어 주세요.`)
    .optional()
    .transform((v) => (v ? v : null));

/** http(s) 주소만 허용한다(javascript: 등 차단). 비어 있으면 null. */
const optionalUrl = z
  .string()
  .trim()
  .max(300, '링크가 너무 길어요.')
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => {
    if (v === null) return true;
    try {
      const u = new URL(v);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'http:// 또는 https://로 시작하는 주소를 적어 주세요.');

/** 체크박스: 체크하지 않으면 값이 아예 오지 않는다. */
const checkbox = z
  .string()
  .optional()
  .transform((v) => v === 'on' || v === 'true' || v === '1');

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜를 선택해 주세요.');
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, '시각을 선택해 주세요.');

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('이메일 형식을 확인해 주세요.').max(120),
  password: z.string().min(1, '비밀번호를 입력해 주세요.').max(200),
});

export const signupSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('이메일 형식을 확인해 주세요.').max(120),
    password: z
      .string()
      .min(8, '비밀번호는 8자 이상이어야 해요.')
      .max(72, '비밀번호는 72자 이하여야 해요.')
      .regex(/[A-Za-z]/, '비밀번호에 영문자를 넣어 주세요.')
      .regex(/\d/, '비밀번호에 숫자를 넣어 주세요.'),
    name: trimmed(1, 30, '이름'),
    role: z.enum(['OPERATOR', 'VENUE_MANAGER', 'SPACE_PROVIDER']),
    organization: optionalText(60, '소속'),
  })
  .refine((v) => v.role !== 'VENUE_MANAGER' || !!v.organization, {
    path: ['organization'],
    message: '상인회·기관 이름을 적어 주세요.',
  });

export const profileSchema = z.object({
  displayName: trimmed(1, 30, '활동명'),
  bio: trimmed(10, 500, '소개'),
  contentTypes: z.array(contentType).min(1, '콘텐츠 유형을 하나 이상 골라 주세요.').max(CONTENT_KEYS.length),
  region: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || (DISTRICTS as readonly string[]).includes(v), '자치구를 다시 골라 주세요.'),
  portfolioUrl: optionalUrl,
});

export const placeSchema = z
  .object({
    name: trimmed(2, 40, '이름'),
    description: trimmed(10, 1000, '소개'),
    address: trimmed(2, 100, '주소'),
    district: z.enum(DISTRICTS, '자치구를 골라 주세요.'),
    lat: z.coerce.number('지도에서 위치를 찍어 주세요.'),
    lng: z.coerce.number('지도에서 위치를 찍어 주세요.'),
    ruleNoise: trimmed(2, 300, '소음 규칙'),
    ruleClosing: trimmed(2, 300, '마감 시간 규칙'),
    ruleCleanliness: trimmed(2, 300, '청결 규칙'),
    ruleEtc: optionalText(500, '기타 규칙'),
    // 현장 비상 연락처(이름과 전화번호). 확정된 셀러에게만 보인다
    emergencyContact: optionalText(80, '비상 연락처'),
    // 2단계(민간 공간) 전용
    daytimeBusiness: optionalText(200, '낮 영업 안내'),
    landlordConsent: checkbox,
    // 음식 유형을 열 수 있는 곳인지(조리 설비와 영업신고)
    // 자리의 종류와, 이 자리에서 셀러를 받을 수 있는 근거
    category: z.enum(['NIGHT_MARKET', 'SHOPPING_STREET', 'PUBLIC_SPACE', 'CLOSED_SHOP'], '자리 종류를 골라 주세요.'),
    permitBasis: trimmed(2, 200, '운영 근거'),
    kitchenReady: checkbox,
    kitchenNote: optionalText(200, '설비·신고 내용'),
    depositAmount: z.coerce.number().int().min(0).max(10_000_000).optional(),
  })
  .refine((v) => isInSeoulBounds(v.lat, v.lng), { path: ['lat'], message: '서울 안의 위치를 지도에서 찍어 주세요.' });

export const slotSchema = z
  .object({
    title: trimmed(2, 40, '자리 이름'),
    date: dateStr,
    startTime: timeStr,
    endTime: timeStr,
    allowedTypes: z.array(contentType).min(1, '허용할 콘텐츠 유형을 하나 이상 골라 주세요.'),
    areaSqm: z.coerce.number('면적을 숫자로 적어 주세요.').min(1, '면적은 1㎡ 이상이어야 해요.').max(2000, '면적을 확인해 주세요.'),
    hasPower: checkbox,
    hasWater: checkbox,
    feeType: z.enum(['FREE', 'FEE', 'SUBSIDY', 'REVENUE_SHARE']),
    amount: z.coerce.number('금액을 숫자로 적어 주세요.').int('금액은 원 단위 정수로 적어 주세요.').min(0).max(10_000_000, '금액을 확인해 주세요.').default(0),
    // 수익 배분일 때 거점이 받는 비율(%)
    sharePct: z
      .union([z.literal(''), z.coerce.number('비율을 숫자로 적어 주세요.').int('비율은 정수로 적어 주세요.').min(0, '비율은 0% 이상이어야 해요.').max(MAX_PLACE_SHARE_PCT, `거점 몫은 ${MAX_PLACE_SHARE_PCT}%까지 정할 수 있어요.`)])
      .optional()
      .transform((v) => (typeof v === 'number' ? v : null)),
    deadlineDate: dateStr,
    deadlineTime: timeStr,
    note: optionalText(500, '안내 사항'),
    // 비·눈이 올 때의 계획. 등록할 때 반드시 고른다
    rainPlan: z.enum(['PROCEED', 'POSTPONE', 'CANCEL'], '비가 올 때의 계획을 골라 주세요.'),
    depositAmount: z.coerce.number().int().min(0).max(10_000_000).optional(),
  })
  .refine((v) => (v.feeType !== 'FEE' && v.feeType !== 'SUBSIDY') || v.amount > 0, { path: ['amount'], message: '금액을 입력해 주세요.' })
  .refine((v) => v.feeType !== 'REVENUE_SHARE' || v.sharePct != null, { path: ['sharePct'], message: '거점이 받을 비율을 입력해 주세요.' });

/** 셀러의 출석: 참석 확인 또는 현장 도착 확인(안전 점검을 마쳤다는 표시와 함께) */
export const attendanceSchema = z.object({ action: z.enum(['RECONFIRM', 'ARRIVE']), safetyChecked: checkbox });

/** 호스트의 노쇼 기록·취소. JSON의 true·false는 문자열로 바뀌어 들어온다(jsonToObject). 빠뜨리면 거부한다 */
export const noShowSchema = z.object({ noShow: z.enum(['true', 'false'], '노쇼 여부를 보내 주세요.').transform((v) => v === 'true') });

/** 매출 신고(수익 배분 슬롯) */
export const salesSchema = z.object({
  // 빈 칸을 0원으로 받아들이지 않는다(매출이 없었다면 0을 직접 적어야 한다)
  salesAmount: z
    .string('매출을 적어 주세요.')
    .trim()
    .min(1, '매출을 적어 주세요.')
    .transform(Number)
    .pipe(z.number('매출을 숫자로 적어 주세요.').int('매출은 원 단위 정수로 적어 주세요.').min(0, '매출은 0원 이상이어야 해요.').max(1_000_000_000, '매출을 확인해 주세요.')),
});

export const applicationSchema = z.object({
  contentType,
  title: trimmed(2, 40, '콘텐츠 이름'),
  intro: trimmed(10, 500, '소개'),
  plan: trimmed(10, 1000, '운영 계획'),
  portfolioUrl: optionalUrl,
  // 추천 연령대. 고르지 않으면 전 연령
  targetAges: z.array(z.enum(['A10', 'A20', 'A30', 'A40', 'A50'])).max(5).optional().transform((v) => v ?? []),
  agreeRules: checkbox.refine((v) => v, '운영 규칙에 동의해야 지원할 수 있어요.'),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, '별점을 골라 주세요.').max(5),
  comment: trimmed(5, 500, '리뷰'),
});

export const ABUSE_REASONS = ['허위·과장 정보', '불법·위험 행위', '부적절한 표현', '사기·금전 요구', '기타'] as const;

export const abuseSchema = z.object({
  targetType: z.enum(['SLOT', 'PLACE', 'USER', 'REVIEW']),
  targetId: z.string().min(1).max(40),
  reason: z.enum(ABUSE_REASONS, '신고 사유를 골라 주세요.'),
  detail: optionalText(500, '상세 내용'),
});

/**
 * 선택 항목: 비워 두면 null.
 * 고르지 않은 라디오 버튼은 폼에 키 자체가 없다. 변환(transform) 앞에 optional을 두어야 키가 없는 입력도 통과한다.
 */
const optionalEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.literal('')])
    .optional()
    .transform((v) => (v ? (v as T[number]) : null));

const optionalCount = (max: number, label: string) =>
  z
    .union([z.literal(''), z.coerce.number(`${label}은(는) 숫자로 적어 주세요.`).int(`${label}은(는) 정수로 적어 주세요.`).min(0, `${label}은(는) 0 이상이어야 해요.`).max(max, `${label}을(를) 확인해 주세요.`)])
    .optional()
    .transform((v) => (typeof v === 'number' ? v : null));

/** 방문 확인: 기기 값과 선택 문항 두 개 */
export const checkinSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9-]{16,64}$/, '다시 시도해 주세요.'),
  reason: optionalEnum(['FOR_CONTENT', 'ALREADY_HERE']),
  nextAction: optionalEnum(['DINING', 'CAFE', 'SHOPPING', 'OTHER_CONTENT', 'HOME']),
});

/** 쿠폰 받기: 방문 확인 때 보낸 기기 값과 고른 참여 상점 */
export const couponIssueSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9-]{16,64}$/, '다시 시도해 주세요.'),
  shopId: z.string().min(1, '가게를 골라 주세요.').max(40),
});

/** 쿠폰 사용 확인: 가게 번호 4자리 */
export const couponRedeemSchema = z.object({ pin: z.string().regex(/^\d{4}$/, '가게 번호 4자리를 입력해 주세요.') });

/** 참여 상점 등록·수정 */
export const shopSchema = z.object({
  name: trimmed(2, 30, '가게 이름'),
  category: z.enum(['FOOD', 'CAFE', 'BAR', 'GOODS', 'ETC'], '가게 종류를 골라 주세요.'),
  benefit: trimmed(2, 60, '쿠폰 혜택'),
  address: optionalText(60, '위치 안내'),
  pin: z.string().regex(/^\d{4}$/, '사용 확인 번호는 숫자 4자리로 정해 주세요.'),
  // 보내지 않으면 그대로 둔다(등록할 때는 받는 것으로 본다)
  active: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
});

/** 현장 기록: 세 값 모두 비울 수 있다 */
export const outcomeSchema = z.object({
  headcount: optionalCount(100000, '현장 인원'),
  merchantReaction: optionalEnum(['HELPED', 'NEUTRAL', 'HURT']),
  complaintCount: optionalCount(999, '민원 건수'),
});

export const decisionSchema = z.object({
  note: optionalText(300, '메모'),
  agreeRules: checkbox,
});

// ── 폼 처리 도우미 ──

export interface ActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** 성공 순간의 종류. 화면에서 축하 야치를 띄울 때 쓴다. */
  celebrate?: 'applied' | 'confirmed' | 'reviewed' | 'saved' | 'signedUp' | 'checkedIn';
  /** 성공 뒤 이동할 경로 */
  goto?: string;
}

export const initialState: ActionState = { ok: false };

const MULTI_KEYS = new Set(['allowedTypes', 'contentTypes', 'targetAges']);

/** FormData → 일반 객체. 체크박스 묶음은 배열로 모은다. 파일은 제외한다. */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith('$')) continue; // React 내부 필드
    const all = fd.getAll(key).filter((v): v is string => typeof v === 'string');
    if (MULTI_KEYS.has(key)) out[key] = all;
    else if (all.length) out[key] = all[all.length - 1];
  }
  for (const k of MULTI_KEYS) if (!(k in out) && fd.has(`__has_${k}`)) out[k] = [];
  return out;
}

type Parsed<T extends z.ZodType> = { ok: true; data: z.output<T> } | { ok: false; state: ActionState };

function parseObject<T extends z.ZodType>(schema: T, obj: Record<string, unknown>, messageOf: (message: string) => string = (m) => m): Parsed<T> {
  const r = schema.safeParse(obj);
  if (r.success) return { ok: true, data: r.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? '_');
    if (!fieldErrors[key]) fieldErrors[key] = messageOf(issue.message);
  }
  return { ok: false, state: { ok: false, message: '입력한 내용을 다시 확인해 주세요.', fieldErrors } };
}

export function parseForm<T extends z.ZodType>(schema: T, fd: FormData): Parsed<T> {
  return parseObject(schema, formToObject(fd));
}

/**
 * JSON 본문 → 폼과 같은 모양의 객체. 스키마는 폼 값(문자열)을 기준으로 쓰여 있으므로 같은 규칙으로 맞춘다.
 *  - 숫자와 불리언은 문자열로 바꾼다(폼에서 "7", "true"로 오는 것과 같다. false는 체크하지 않은 것과 같다)
 *  - null은 키가 없는 것으로 본다(폼에서 비워 둔 것과 같다)
 *  - 묶음 항목(allowedTypes 등)은 문자열 배열만 받는다
 */
export function jsonToObject(body: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return out;
  for (const [key, v] of Object.entries(body as Record<string, unknown>)) {
    if (key.startsWith('$') || v === null || v === undefined) continue;
    if (MULTI_KEYS.has(key)) out[key] = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : v;
    else if (typeof v === 'number' || typeof v === 'boolean') out[key] = String(v);
    else out[key] = v;
  }
  return out;
}

/**
 * 스키마에 한국어 문구를 따로 적지 않은 항목은 zod의 기본 영어 문구가 나온다.
 * 폼은 항상 모든 칸을 보내서 드러나지 않지만 JSON에서는 키를 빠뜨릴 수 있으므로, 그런 문구는 일반적인 한국어 안내로 바꾼다.
 */
function koreanIssue(message: string): string {
  if (/[가-힣]/.test(message)) return message;
  return /received undefined$/.test(message) ? '필수 항목이에요.' : '값을 확인해 주세요.';
}

/** JSON API용: 폼과 같은 스키마로 JSON 본문을 검증한다. */
export function parseJson<T extends z.ZodType>(schema: T, body: unknown): Parsed<T> {
  return parseObject(schema, jsonToObject(body), koreanIssue);
}
