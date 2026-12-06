// 서울의 다른 밤: 이 플랫폼의 일정이 아닌, 서울시가 공개한 공공데이터의 밤 즐길거리.
//   - CULTURE_EVENT 서울시 문화행사 정보(서울 열린데이터광장 OA-15486, 서비스 culturalEventInfo, 원천 서울문화포털)
//   - NIGHT_VIEW    서울시 야경명소 정보(서울 열린데이터광장 OA-22579, 서비스 viewNightSpot, 원천 서울문화포털 "서울의 밤")
// 둘 다 매일 갱신되고 공공누리 1유형(출처 표시)이다. 화면에는 출처를 항상 함께 적고, 플랫폼 일정처럼 보이게 하지 않는다.
// 이 파일은 순수 함수만 둔다(웹·앱·수집기가 함께 쓴다).
import type { ContentTypeKey } from './content-types';

export type OutsideSourceKey = 'CULTURE_EVENT' | 'NIGHT_VIEW';

export const OUTSIDE_SOURCE: Record<OutsideSourceKey, { service: string; dataset: string; label: string; origin: string }> = {
  CULTURE_EVENT: { service: 'culturalEventInfo', dataset: 'OA-15486', label: '서울시 문화행사 정보', origin: '서울문화포털' },
  NIGHT_VIEW: { service: 'viewNightSpot', dataset: 'OA-22579', label: '서울시 야경명소 정보', origin: '서울문화포털 서울의 밤' },
};

/** 정규화한 한 건. 값은 원문을 가능한 그대로 두고(시간·요금 표기 등), 화면이 해석하지 않는다. */
export interface OutsideSpotN {
  source: OutsideSourceKey;
  /** 원천에서 이 건을 가리키는 값. 문화행사는 서울문화포털의 cultcode, 야경명소는 이름 */
  sourceKey: string;
  /** 원문 분류(문화행사의 CODENAME, 야경명소의 SUBJECT_CD) */
  category: string;
  title: string;
  placeName: string;
  address: string | null;
  district: string | null;
  lat: number;
  lng: number;
  /** YYYY-MM-DD. 야경명소는 없다 */
  startDate: string | null;
  endDate: string | null;
  /** 운영·공연 시간 원문 */
  timeText: string;
  /** 시간 표기에 저녁 7시 이후가 있거나(공연·전시 마감 등) 밤 표현이 있다 */
  nightOk: boolean;
  isFree: boolean | null;
  feeText: string | null;
  /** 원문 안내 페이지 */
  url: string | null;
  imageUrl: string | null;
  description: string | null;
  /** 대중교통 안내(야경명소의 지하철) */
  transit: string | null;
}

const SEOUL = { latMin: 37.4, latMax: 37.72, lngMin: 126.76, lngMax: 127.19 };

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());
const orNull = (s: string): string | null => (s ? s : null);
const num = (v: unknown): number | null => {
  const n = Number(str(v));
  return Number.isFinite(n) && n !== 0 ? n : null;
};

const ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", middot: '·', sdot: '·', bull: '·', hellip: '…',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', times: '×',
};

/** HTML 태그와 엔터티를 걷어 낸 일반 글. 문단 사이는 줄바꿈 하나로 둔다 */
export function stripHtml(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

/** "서울특별시 용산구 남산공원길 105" → "용산구" */
export function districtFromAddress(addr: string): string | null {
  const m = /([가-힣]{1,4}구)(?:\s|$)/.exec(addr.replace(/^서울(특별)?시\s*/, ''));
  return m ? m[1] : null;
}

/** 시간 표기의 시각들(분). end는 "~20:00"처럼 범위의 끝에 온 시각이다. "19시 30분"도 읽는다 */
export function timesIn(text: string): { minute: number; end: boolean }[] {
  const out: { minute: number; end: boolean }[] = [];
  const re = /(\d{1,2})\s*(?::|시)\s*(\d{2})?/g;
  for (const m of text.matchAll(re)) {
    const h = Number(m[1]);
    const mm = m[2] ? Number(m[2]) : 0;
    if (h > 29 || mm > 59) continue;
    const before = text.slice(0, m.index).trimEnd();
    out.push({ minute: h * 60 + mm, end: /[~\-–～]$/.test(before) });
  }
  return out;
}

/**
 * 시간 표기에서 끝나는 시각(분)을 읽는다. "19:30~21:00"처럼 범위의 끝으로 적힌 시각 가운데 가장 늦은 것이다.
 * 범위로 적히지 않았으면(시작 시각만 있으면) null. 자정을 넘긴 "25:00" 같은 표기는 그대로 1500분으로 돌려준다.
 */
export function endMinuteOf(text: string): number | null {
  const ends = timesIn(text)
    .filter((t) => t.end)
    .map((t) => t.minute);
  return ends.length ? Math.max(...ends) : null;
}

// "연중무휴"·"상시"는 밤을 뜻하지 않는다(낮에만 여는 곳도 쓴다)
const NIGHT_WORDS = /야간|밤|일몰|점등/;

/**
 * 밤에 즐길 수 있다고 볼 수 있는가.
 * 저녁 7시 이후에 시작하는 시각이 있거나, 7시 반 이후까지 여는 범위가 있거나, 밤 표현이 있다.
 * "10:00~19:00"(7시에 닫는 전시)은 밤으로 보지 않는다.
 */
export function isNightTime(text: string): boolean {
  if (timesIn(text).some((t) => (t.end ? t.minute >= 19 * 60 + 30 : t.minute >= 19 * 60))) return true;
  return NIGHT_WORDS.test(text);
}

/** 어린이·학생만 대상으로 하는 행사(밤 즐길거리로 보지 않는다) */
export function isKidsOnly(target: string): boolean {
  return /초등|중학|고등|고교|어린이|유아|아동|청소년/.test(target) && !/성인|누구나|전체|전 ?연령|일반/.test(target);
}

/** "2026-12-05 00:00:00.0" → "2026-12-05" */
function ymd(v: unknown): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(str(v));
  return m ? m[1] : null;
}

function inSeoul(lat: number | null, lng: number | null): lat is number {
  return lat != null && lng != null && lat >= SEOUL.latMin && lat <= SEOUL.latMax && lng >= SEOUL.lngMin && lng <= SEOUL.lngMax;
}

const httpUrl = (s: string): string | null => (/^https?:\/\//i.test(s) ? s : null);

/** 문화행사 한 행. 좌표가 서울 밖이거나 없으면 버린다 */
export function normalizeCultureEvent(row: Record<string, unknown>): OutsideSpotN | null {
  const title = str(row.TITLE);
  const lat = num(row.LAT);
  const lng = num(row.LOT);
  if (!title || !inSeoul(lat, lng)) return null;
  const portal = str(row.HMPG_ADDR);
  const code = /cultcode=(\d+)/.exec(portal)?.[1];
  const startDate = ymd(row.STRTDATE);
  const timeText = str(row.PRO_TIME);
  const desc = [str(row.USE_TRGT) ? `이용 대상: ${str(row.USE_TRGT)}` : '', str(row.PLAYER) ? `출연: ${str(row.PLAYER)}` : '', str(row.PROGRAM), str(row.ETC_DESC)]
    .filter(Boolean)
    .join('\n');
  return {
    source: 'CULTURE_EVENT',
    sourceKey: code ?? `${title}|${str(row.PLACE)}|${startDate ?? ''}`,
    category: str(row.CODENAME) || '문화행사',
    title,
    placeName: str(row.PLACE) || title,
    address: null,
    district: orNull(str(row.GUNAME)),
    lat,
    lng: lng!,
    startDate,
    endDate: ymd(row.END_DATE) ?? startDate,
    timeText,
    nightOk: isNightTime(timeText) && !isKidsOnly(str(row.USE_TRGT)),
    isFree: str(row.IS_FREE) === '무료' ? true : str(row.IS_FREE) === '유료' ? false : null,
    feeText: orNull(str(row.USE_FEE)),
    url: httpUrl(portal) ?? httpUrl(str(row.ORG_LINK)),
    imageUrl: httpUrl(str(row.MAIN_IMG)),
    description: orNull(stripHtml(desc).slice(0, 800)),
    transit: null,
  };
}

/** 야경명소 한 행 */
export function normalizeNightView(row: Record<string, unknown>): OutsideSpotN | null {
  const title = str(row.TITLE);
  const lat = num(row.LA);
  const lng = num(row.LO);
  if (!title || !inSeoul(lat, lng)) return null;
  const addr = str(row.ADDR);
  const timeText = str(row.OPERATING_TIME);
  return {
    source: 'NIGHT_VIEW',
    sourceKey: title,
    category: str(row.SUBJECT_CD) || '야경명소',
    title,
    placeName: title,
    address: orNull(addr),
    district: districtFromAddress(addr),
    lat,
    lng: lng!,
    startDate: null,
    endDate: null,
    timeText,
    // 야경명소는 그 자체가 밤에 가는 곳이다
    nightOk: true,
    isFree: str(row.FREE_YN) === '무료' ? true : str(row.FREE_YN) === '유료' ? false : null,
    feeText: orNull(str(row.ENTR_FEE)),
    url: httpUrl(str(row.URL)),
    imageUrl: null,
    description: orNull(stripHtml(str(row.CONTENTS)).slice(0, 1200)),
    transit: orNull([str(row.SUBWAY), str(row.BUS)].filter(Boolean).join('\n')),
  };
}

/** 그 날(YYYY-MM-DD)에 기간이 걸친 행사인가. 야경명소는 언제나 참이다 */
export function isOnDay(spot: { startDate: string | null; endDate: string | null }, day: string): boolean {
  if (!spot.startDate && !spot.endDate) return true;
  return (spot.startDate ?? day) <= day && day <= (spot.endDate ?? spot.startDate ?? day);
}

/**
 * 문화행사 분류를 플랫폼 유형 칩과 맞춘다(유형 칩으로 거를 때만 쓴다). 맞는 유형이 없으면 null.
 * 그림이 없는 행사의 썸네일에도 이 유형의 그림을 쓴다.
 */
export function outsideTypeOf(category: string): ContentTypeKey | null {
  if (/콘서트|클래식|국악|무용|연극|뮤지컬|오페라|공연|독주|독창/.test(category)) return 'PERFORMANCE';
  if (/전시|미술/.test(category)) return 'EXHIBITION';
  if (/교육|체험/.test(category)) return 'CLASS';
  if (/축제/.test(category)) return 'EXPERIENCE';
  if (/영화/.test(category)) return 'EXHIBITION';
  return null;
}
