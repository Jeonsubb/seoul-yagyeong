// 서울의 다른 밤(문화행사·야경명소) 수집과 저장, 샘플 스냅샷.
// - 야경명소(viewNightSpot)는 50여 곳이라 한 번에 받는다.
// - 문화행사(culturalEventInfo)는 시작일이 늦은 순으로 나온다. 1,000건씩 받다가 그 쪽의 가장 이른 시작일이
//   OLDEST_START_DAYS일보다 오래되면 멈춘다(오래 하는 전시도 담기게). 끝난 행사는 버린다.
//   날짜 필터(DATE)는 "그날 시작하거나 끝나는 행사"만 돌려줘서 쓰지 않는다.
// - 출처마다 통째로 바꾼다. 한 출처의 수집이 실패하면 그 출처는 지난번 값을 그대로 둔다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { prisma } from '../db';
import { normalizeCultureEvent, normalizeNightView, type OutsideSourceKey, type OutsideSpotN } from '../domain/outside';
import type { SeoulClient } from '../seoul/client';
import { addDaysKst, kstDateStr } from '../time';
import { SAMPLE_DIR } from './dataset';
import { setMeta } from './store';

type Log = (m: string) => void;

const PAGE = 1000;
const MAX_PAGES = 6;
const OLDEST_START_DAYS = 200;

export interface OutsideDataset {
  fetchedAt: string;
  /** 출처별 결과. 실패한 출처는 null */
  bySource: Record<OutsideSourceKey, OutsideSpotN[] | null>;
}

export interface OutsideMeta {
  lastSuccessAt: string;
  mode: 'LIVE' | 'SAMPLE';
  events: number;
  spots: number;
}

function rowsOf(json: unknown, service: string): Record<string, unknown>[] {
  const body = (json as Record<string, { row?: unknown }>)[service];
  return Array.isArray(body?.row) ? (body.row as Record<string, unknown>[]) : [];
}

function dedupe(list: OutsideSpotN[]): OutsideSpotN[] {
  const seen = new Map<string, OutsideSpotN>();
  for (const s of list) if (!seen.has(s.sourceKey)) seen.set(s.sourceKey, s);
  return [...seen.values()];
}

export async function fetchOutsideLive(client: Pick<SeoulClient, 'request'>, now = new Date(), log: Log = () => {}): Promise<OutsideDataset> {
  const today = kstDateStr(now);
  const oldest = addDaysKst(today, -OLDEST_START_DAYS);
  const bySource: OutsideDataset['bySource'] = { CULTURE_EVENT: null, NIGHT_VIEW: null };

  try {
    const rows = rowsOf(await client.request('viewNightSpot/1/1000/'), 'viewNightSpot');
    bySource.NIGHT_VIEW = dedupe(rows.map(normalizeNightView).filter((s): s is OutsideSpotN => s !== null));
    log(`야경명소 ${bySource.NIGHT_VIEW.length}곳`);
  } catch (e) {
    log(`야경명소 수집 실패: ${(e as Error).message}`);
  }

  try {
    const events: OutsideSpotN[] = [];
    for (let p = 0; p < MAX_PAGES; p++) {
      const start = p * PAGE + 1;
      const rows = rowsOf(await client.request(`culturalEventInfo/${start}/${start + PAGE - 1}/`), 'culturalEventInfo');
      for (const r of rows) {
        const s = normalizeCultureEvent(r);
        if (s && (s.endDate ?? s.startDate ?? '') >= today) events.push(s);
      }
      const starts = rows.map((r) => String(r.STRTDATE ?? '').slice(0, 10)).filter(Boolean).sort();
      if (rows.length < PAGE || (starts[0] && starts[0] < oldest)) break;
    }
    bySource.CULTURE_EVENT = dedupe(events);
    log(`문화행사(끝나지 않은 것) ${bySource.CULTURE_EVENT.length}건`);
  } catch (e) {
    log(`문화행사 수집 실패: ${(e as Error).message}`);
  }

  return { fetchedAt: now.toISOString(), bySource };
}

/** 받은 출처만 통째로 바꾸고 메타를 남긴다. 저장한 건수를 돌려준다 */
export async function storeOutside(ds: OutsideDataset, mode: 'LIVE' | 'SAMPLE'): Promise<{ events: number; spots: number }> {
  const fetchedAt = new Date(ds.fetchedAt);
  for (const source of ['CULTURE_EVENT', 'NIGHT_VIEW'] as const) {
    const list = ds.bySource[source];
    if (!list) continue;
    await prisma.$transaction([
      prisma.outsideSpot.deleteMany({ where: { source } }),
      prisma.outsideSpot.createMany({ data: list.map((s) => ({ ...s, isSample: mode === 'SAMPLE', fetchedAt })) }),
    ]);
  }
  const [events, spots] = await Promise.all([prisma.outsideSpot.count({ where: { source: 'CULTURE_EVENT' } }), prisma.outsideSpot.count({ where: { source: 'NIGHT_VIEW' } })]);
  await setMeta('outside', { lastSuccessAt: ds.fetchedAt, mode, events, spots } satisfies OutsideMeta);
  return { events, spots };
}

// ── 샘플 스냅샷(data/samples/outside.json.gz): 인증키가 없을 때만 쓰고, 화면에 "샘플"로 표시된다 ──

export const OUTSIDE_SAMPLE = path.join(SAMPLE_DIR, 'outside.json.gz');

export function writeOutsideSample(ds: OutsideDataset, file = OUTSIDE_SAMPLE) {
  const body = { note: '서울 열린데이터광장 OpenAPI(culturalEventInfo, viewNightSpot)의 실제 응답을 정규화한 샘플 스냅샷', ...ds };
  fs.writeFileSync(file, zlib.gzipSync(Buffer.from(JSON.stringify(body)), { level: 9 }));
}

export function outsideSampleExists(file = OUTSIDE_SAMPLE): boolean {
  return fs.existsSync(file);
}

export function readOutsideSample(file = OUTSIDE_SAMPLE): OutsideDataset {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as OutsideDataset;
  return { fetchedAt: raw.fetchedAt, bySource: raw.bySource };
}
