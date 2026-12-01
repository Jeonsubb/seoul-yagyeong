// 좌표 유틸리티.
// 상권 영역(TbgisTrdarRelm)의 XCNTS_VALUE / YDNTS_VALUE는 EPSG:5181
// (GRS80 타원체, 중부원점 38°N 127°E, 가산값 X 200000 / Y 500000, 축척 1.0) 평면좌표다.
// 외부 라이브러리 없이 횡축 메르카토르 역변환(Snyder 공식)으로 WGS84 위경도로 바꾼다.

const A = 6378137.0; // GRS80 장반경
const F = 1 / 298.257222101;
const E2 = 2 * F - F * F;
const EP2 = E2 / (1 - E2);
const LAT0 = (38 * Math.PI) / 180;
const LON0 = (127 * Math.PI) / 180;
const K0 = 1.0;
const FALSE_E = 200000;
const FALSE_N = 500000;

function meridianArc(phi: number): number {
  const e4 = E2 * E2;
  const e6 = e4 * E2;
  return (
    A *
    ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi))
  );
}

const M0 = meridianArc(LAT0);

/** EPSG:5181 (x: 동쪽, y: 북쪽, 미터) → WGS84 위경도 */
export function epsg5181ToWgs84(x: number, y: number): { lat: number; lng: number } {
  const m = M0 + (y - FALSE_N) / K0;
  const mu = m / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);
  const c1 = EP2 * cos1 * cos1;
  const t1 = tan1 * tan1;
  const n1 = A / Math.sqrt(1 - E2 * sin1 * sin1);
  const r1 = (A * (1 - E2)) / Math.pow(1 - E2 * sin1 * sin1, 1.5);
  const d = (x - FALSE_E) / (n1 * K0);

  const lat =
    phi1 -
    ((n1 * tan1) / r1) *
      ((d * d) / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d ** 6) / 720);
  const lng =
    LON0 +
    (d - ((1 + 2 * t1 + c1) * d ** 3) / 6 + ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d ** 5) / 120) /
      cos1;

  return { lat: (lat * 180) / Math.PI, lng: (lng * 180) / Math.PI };
}

/** 두 위경도 사이의 거리(미터, 하버사인) */
export function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371008.8;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 서울 권역 대략 범위 안인지 (입력값 검증용) */
export function isInSeoulBounds(lat: number, lng: number): boolean {
  return lat >= 37.41 && lat <= 37.72 && lng >= 126.75 && lng <= 127.2;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** 후보 중 가장 가까운 것을 찾는다. maxM을 넘으면 null. */
export function nearest<T extends { lat: number | null; lng: number | null }>(
  lat: number,
  lng: number,
  candidates: T[],
  maxM = Infinity,
): { item: T; distanceM: number } | null {
  let best: { item: T; distanceM: number } | null = null;
  for (const c of candidates) {
    if (c.lat == null || c.lng == null) continue;
    const d = haversineM(lat, lng, c.lat, c.lng);
    if (d <= maxM && (!best || d < best.distanceM)) best = { item: c, distanceM: d };
  }
  return best;
}
