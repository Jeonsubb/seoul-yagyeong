// 수집 데이터셋의 형태와, 실제 API 수집 / 샘플 파일 입출력.
// 실제 수집본과 샘플 스냅샷이 같은 타입을 쓰므로 이후 저장·점수 계산 경로가 하나로 합쳐진다.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { SeoulClient } from '../seoul/client';
import { HOTSPOTS } from '../seoul/hotspots';
import {
  normalizeCityData,
  normalizeFlpop,
  normalizeSales,
  normalizeStores,
  normalizeTradeArea,
  type CitySnapshotN,
  type FlpopN,
  type SalesN,
  type StoresN,
  type TradeAreaN,
} from '../seoul/normalize';
import { recentQuarterCodes } from '../time';

export interface QuarterlyDataset {
  quarter: string;
  fetchedAt: string; // ISO
  areas: TradeAreaN[];
  flpop: FlpopN[];
  sales: SalesN[];
  stores: StoresN[];
}

export interface RealtimeDataset {
  collectedAt: string; // ISO
  snapshots: CitySnapshotN[];
  failed: string[];
}

type Log = (msg: string) => void;

/** 세 분기 데이터셋이 모두 존재하는 가장 최근 분기를 찾는다. */
export async function findLatestQuarter(client: SeoulClient, now = new Date()): Promise<string | null> {
  for (const q of recentQuarterCodes(now, 8)) {
    // 하나라도 없으면 나머지는 확인하지 않는다(호출 수 절약).
    if (!(await client.quarterExists('VwsmTrdarFlpopQq', q))) continue;
    if (!(await client.quarterExists('VwsmTrdarSelngQq', q))) continue;
    if (!(await client.quarterExists('VwsmTrdarStorQq', q))) continue;
    return q;
  }
  return null;
}

export async function fetchQuarterlyLive(client: SeoulClient, quarter: string, log: Log = () => {}): Promise<QuarterlyDataset> {
  const notNull = <T>(v: T | null): v is T => v !== null;
  const progress = (label: string) => (got: number, total: number) => {
    if (got === total || got % 10000 === 0) log(`${label}: ${got}/${total}`);
  };

  const relm = await client.fetchAllRows('TbgisTrdarRelm', undefined, progress('영역-상권'));
  const flpop = await client.fetchAllRows('VwsmTrdarFlpopQq', quarter, progress('길단위인구-상권'));
  const sales = await client.fetchAllRows('VwsmTrdarSelngQq', quarter, progress('추정매출-상권'));
  const stores = await client.fetchAllRows('VwsmTrdarStorQq', quarter, progress('점포-상권'));

  return {
    quarter,
    fetchedAt: new Date().toISOString(),
    areas: relm.rows.map(normalizeTradeArea).filter(notNull),
    flpop: flpop.rows.map(normalizeFlpop).filter(notNull),
    sales: sales.rows.map(normalizeSales).filter(notNull),
    stores: stores.rows.map(normalizeStores).filter(notNull),
  };
}

/** 연속으로 이만큼 실패하면 API 장애로 보고 그 회차를 중단한다. */
export const REALTIME_MAX_CONSECUTIVE_FAILS = 3;

/**
 * 121개 장소를 한 번에 1곳씩 순회한다(공식 명세의 호출 제약). 실패한 장소는 건너뛰고 목록으로 돌려준다.
 * 연속으로 실패하면 API 장애로 보고 남은 장소를 호출하지 않는다. 장애 중에 장소마다 재시도를
 * 끝까지 반복하면 한 회차가 몇 시간씩 걸리고 호출 수만 늘기 때문이다. 다음 회차에 다시 시도한다.
 */
export async function fetchRealtimeLive(client: Pick<SeoulClient, 'fetchCityData'>, log: Log = () => {}): Promise<RealtimeDataset> {
  const snapshots: CitySnapshotN[] = [];
  const failed: string[] = [];
  let consecutive = 0;
  for (let i = 0; i < HOTSPOTS.length; i++) {
    const h = HOTSPOTS[i];
    try {
      const city = await client.fetchCityData(h.areaCd);
      const snap = normalizeCityData(city);
      if (snap) {
        snapshots.push(snap);
        consecutive = 0;
      } else {
        failed.push(h.areaCd);
      }
    } catch (e) {
      failed.push(h.areaCd);
      consecutive += 1;
      log(`실시간 실패 ${h.areaCd} ${h.name}: ${(e as Error).message}`);
      const budget = (e as { code?: string }).code === 'BUDGET';
      if (budget || consecutive >= REALTIME_MAX_CONSECUTIVE_FAILS) {
        const rest = HOTSPOTS.slice(i + 1).map((x) => x.areaCd);
        failed.push(...rest);
        log(budget ? `하루 호출 상한에 도달해 남은 ${rest.length}곳을 건너뜁니다.` : `연속 ${consecutive}회 실패: API 장애로 보고 남은 ${rest.length}곳을 건너뜁니다. 다음 회차에 다시 시도합니다.`);
        break;
      }
    }
  }
  return { collectedAt: new Date().toISOString(), snapshots, failed };
}

// ── 샘플 파일 (data/samples) ──

export const SAMPLE_DIR = path.join(process.cwd(), 'data', 'samples');

/** 객체 배열을 {cols, rows} 열 지향 형태로 줄여서 gzip으로 쓴다. */
function writeTable(file: string, meta: Record<string, unknown>, items: object[]) {
  const cols = items.length ? Object.keys(items[0]) : [];
  const rows = items.map((it) => cols.map((c) => (it as Record<string, unknown>)[c]));
  const buf = zlib.gzipSync(Buffer.from(JSON.stringify({ ...meta, cols, rows })), { level: 9 });
  fs.writeFileSync(file, buf);
}

function readTable<T>(file: string): { meta: Record<string, unknown>; items: T[] } {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as {
    cols: string[];
    rows: unknown[][];
  } & Record<string, unknown>;
  const { cols, rows, ...meta } = raw;
  const items = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])) as T);
  return { meta, items };
}

export interface SampleManifest {
  note: string;
  quarter: string;
  quarterlyFetchedAt: string;
  realtimeCollectedAt: string;
  counts: Record<string, number>;
}

export function writeSamples(q: QuarterlyDataset, rt: RealtimeDataset, dir = SAMPLE_DIR) {
  fs.mkdirSync(dir, { recursive: true });
  const meta = { source: '서울 열린데이터광장 OpenAPI', quarter: q.quarter, fetchedAt: q.fetchedAt };
  writeTable(path.join(dir, 'trade-areas.json.gz'), { ...meta, service: 'TbgisTrdarRelm' }, q.areas);
  writeTable(path.join(dir, 'flpop.json.gz'), { ...meta, service: 'VwsmTrdarFlpopQq' }, q.flpop);
  writeTable(path.join(dir, 'sales.json.gz'), { ...meta, service: 'VwsmTrdarSelngQq' }, q.sales);
  writeTable(path.join(dir, 'stores.json.gz'), { ...meta, service: 'VwsmTrdarStorQq' }, q.stores);
  writeTable(
    path.join(dir, 'realtime.json.gz'),
    { source: meta.source, service: 'citydata', collectedAt: rt.collectedAt },
    rt.snapshots,
  );
  const manifest: SampleManifest = {
    note: '실제 OpenAPI 응답을 정규화해 저장한 샘플 스냅샷이다. 인증키가 없을 때만 쓰이며 화면에 "샘플 스냅샷"으로 표기된다.',
    quarter: q.quarter,
    quarterlyFetchedAt: q.fetchedAt,
    realtimeCollectedAt: rt.collectedAt,
    counts: {
      areas: q.areas.length,
      flpop: q.flpop.length,
      sales: q.sales.length,
      stores: q.stores.length,
      realtime: rt.snapshots.length,
    },
  };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

export function samplesExist(dir = SAMPLE_DIR): boolean {
  return fs.existsSync(path.join(dir, 'manifest.json'));
}

export function readSampleManifest(dir = SAMPLE_DIR): SampleManifest {
  return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as SampleManifest;
}

export function readQuarterlySample(dir = SAMPLE_DIR): QuarterlyDataset {
  const m = readSampleManifest(dir);
  return {
    quarter: m.quarter,
    fetchedAt: m.quarterlyFetchedAt,
    areas: readTable<TradeAreaN>(path.join(dir, 'trade-areas.json.gz')).items,
    flpop: readTable<FlpopN>(path.join(dir, 'flpop.json.gz')).items,
    sales: readTable<SalesN>(path.join(dir, 'sales.json.gz')).items,
    stores: readTable<StoresN>(path.join(dir, 'stores.json.gz')).items,
  };
}

export function readRealtimeSample(dir = SAMPLE_DIR): RealtimeDataset {
  const m = readSampleManifest(dir);
  const { items } = readTable<Record<string, unknown>>(path.join(dir, 'realtime.json.gz'));
  const toDate = (v: unknown) => (typeof v === 'string' ? new Date(v) : null);
  const snapshots = items.map(
    (s) =>
      ({
        ...s,
        observedAt: toDate(s.observedAt)!,
        cmrclAt: toDate(s.cmrclAt),
        weatherAt: toDate(s.weatherAt),
      }) as CitySnapshotN,
  );
  return { collectedAt: m.realtimeCollectedAt, snapshots, failed: [] };
}
