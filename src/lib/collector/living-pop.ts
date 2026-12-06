// 서울 생활인구(OA-23016, Spop250mLocalResdDong) 수집과 저장, 샘플 스냅샷.
// - 하루치는 행정동 427곳 × 24시간이다. 야간 시간대(17~24시)만 받는다: 날짜·시간대 한 번에 한 요청(427행).
// - 자료는 닷새쯤 늦게 올라온다. 받아 둔 마지막 날짜보다 뒤의 날짜가 아직 없으면 거기서 멈춘다.
// - 최근 LIVING_POP_DAYS일을 받아 두고 그보다 오래된 값은 지운다. 모든 행정동을 받아 두므로 새 거점도 바로 과거 값을 본다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { prisma } from '../db';
import { LIVING_NIGHT_HOURS, normalizeLivingPop, type LivingPopRow } from '../domain/living-pop';
import type { SeoulClient } from '../seoul/client';
import { addDaysKst, kstDateStr } from '../time';
import { SAMPLE_DIR } from './dataset';
import { setMeta } from './store';

type Log = (m: string) => void;

export const LIVING_POP_SERVICE = 'Spop250mLocalResdDong';
/** 받아 두는 기간(일). 효과 리포트의 가장 긴 기간(56일)에 자료가 늦게 올라오는 날수를 더했다 */
export const LIVING_POP_DAYS = 63;

export interface LivingPopMeta {
  lastSuccessAt: string;
  mode: 'LIVE' | 'SAMPLE';
  /** 받아 둔 첫 날짜와 마지막 날짜(YYYY-MM-DD) */
  firstDate: string | null;
  lastDate: string | null;
  days: number;
}

function rowsOf(json: unknown): Record<string, unknown>[] {
  const body = (json as Record<string, { row?: unknown }>)[LIVING_POP_SERVICE];
  return Array.isArray(body?.row) ? (body.row as Record<string, unknown>[]) : [];
}

/** 한 날짜·한 시간대의 모든 행정동 값. 그날 자료가 없으면 빈 배열 */
export async function fetchLivingPopHour(client: Pick<SeoulClient, 'request'>, date: string, hour: number): Promise<LivingPopRow[]> {
  const json = await client.request(`${LIVING_POP_SERVICE}/1/1000/${date.replace(/-/g, '')}/${String(hour).padStart(2, '0')}`);
  return rowsOf(json)
    .map(normalizeLivingPop)
    .filter((r): r is LivingPopRow => r !== null);
}

export async function storeLivingPop(rows: LivingPopRow[]): Promise<number> {
  if (rows.length === 0) return 0;
  const res = await prisma.livingPop.createMany({ data: rows, skipDuplicates: true });
  return res.count;
}

async function writeMeta(mode: LivingPopMeta['mode'], at: Date): Promise<LivingPopMeta> {
  const agg = await prisma.livingPop.aggregate({ _min: { date: true }, _max: { date: true } });
  const days = await prisma.livingPop.findMany({ distinct: ['date'], select: { date: true } });
  const meta: LivingPopMeta = { lastSuccessAt: at.toISOString(), mode, firstDate: agg._min.date, lastDate: agg._max.date, days: days.length };
  await setMeta('livingPop', meta);
  return meta;
}

/**
 * 아직 받지 않은 날짜의 야간 시간대를 받는다. 오래된 날짜부터 채운다.
 * 돌려주는 값: 새로 받은 날짜 수, 저장한 행 수, 받아 둔 마지막 날짜.
 */
export async function collectLivingPop(client: Pick<SeoulClient, 'request'>, now = new Date(), log: Log = () => {}): Promise<{ dates: number; rows: number; lastDate: string | null }> {
  const today = kstDateStr(now);
  const have = await prisma.livingPop.groupBy({ by: ['date', 'hour'], _count: { _all: true } });
  const hoursBy = new Map<string, number>();
  for (const h of have) hoursBy.set(h.date, (hoursBy.get(h.date) ?? 0) + 1);
  const done = new Set([...hoursBy].filter(([, n]) => n >= LIVING_NIGHT_HOURS.length).map(([d]) => d));
  let newest = [...done].sort().at(-1) ?? null;

  let dates = 0;
  let rows = 0;
  for (let back = LIVING_POP_DAYS; back >= 1; back--) {
    const date = addDaysKst(today, -back);
    if (done.has(date)) continue;
    const first = await fetchLivingPopHour(client, date, LIVING_NIGHT_HOURS[0]);
    if (first.length === 0) {
      // 받아 둔 마지막 날짜보다 뒤라면 아직 올라오지 않은 것이다. 그 뒤 날짜도 없다
      if (newest && date > newest) break;
      continue;
    }
    rows += await storeLivingPop(first);
    for (const hour of LIVING_NIGHT_HOURS.slice(1)) rows += await storeLivingPop(await fetchLivingPopHour(client, date, hour));
    dates += 1;
    newest = newest && newest > date ? newest : date;
    if (dates % 10 === 0) log(`생활인구 ${dates}일째 받는 중(${date})`);
  }
  // 기간을 벗어난 값은 지운다
  await prisma.livingPop.deleteMany({ where: { date: { lt: addDaysKst(today, -(LIVING_POP_DAYS + 7)) } } });
  const meta = await writeMeta('LIVE', now);
  return { dates, rows, lastDate: meta.lastDate };
}

// ── 샘플 스냅샷(data/samples/living-pop.json.gz): 인증키가 없을 때만 쓴다. 예시 거점이 있는 행정동의 실제 값이다 ──

export const LIVING_POP_SAMPLE = path.join(SAMPLE_DIR, 'living-pop.json.gz');

export interface LivingPopSample {
  note: string;
  fetchedAt: string;
  rows: LivingPopRow[];
}

export function writeLivingPopSample(rows: LivingPopRow[], fetchedAt: string, file = LIVING_POP_SAMPLE) {
  const body: LivingPopSample = { note: '서울 열린데이터광장 OpenAPI(Spop250mLocalResdDong)의 실제 응답을 정규화한 샘플 스냅샷. 예시 거점이 있는 행정동의 야간(17~24시) 값', fetchedAt, rows };
  fs.writeFileSync(file, zlib.gzipSync(Buffer.from(JSON.stringify(body)), { level: 9 }));
}

export function livingPopSampleExists(file = LIVING_POP_SAMPLE): boolean {
  return fs.existsSync(file);
}

/** 샘플 스냅샷을 넣는다(API 호출 없음) */
export async function loadLivingPopSample(file = LIVING_POP_SAMPLE): Promise<number> {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as LivingPopSample;
  const n = await storeLivingPop(raw.rows);
  await writeMeta('SAMPLE', new Date(raw.fetchedAt));
  return n;
}
