// 수집 작업 실행기. 실패하면 DB에 남아 있는 마지막 성공 스냅샷이 그대로 쓰인다.

import type { CollectorJob, RunStatus } from '@prisma/client';
import { prisma } from '../db';
import { env } from '../env';
import { createSeoulClient, type SeoulClient } from '../seoul/client';
import {
  fetchQuarterlyLive,
  fetchRealtimeLive,
  findLatestQuarter,
  readQuarterlySample,
  readRealtimeSample,
  samplesExist,
} from './dataset';
import { collectLivingPop, livingPopSampleExists, loadLivingPopSample, type LivingPopMeta } from './living-pop';
import { fetchOutsideLive, outsideSampleExists, readOutsideSample, storeOutside, type OutsideMeta } from './outside';
import {
  computeAndStoreScores,
  getMeta,
  setMeta,
  storeQuarterly,
  storeRealtime,
  type QuarterlyMeta,
  type RealtimeMeta,
} from './store';

const log = (m: string) => console.log(`[collector ${new Date().toISOString()}] ${m}`);

let client: SeoulClient | null = null;
function getClient(): SeoulClient | null {
  if (!env.hasSeoulKey) return null;
  client ??= createSeoulClient({
    key: env.seoulKey,
    minIntervalMs: env.seoulMinIntervalMs,
    dailyBudget: env.seoulDailyBudget,
    onLog: log,
  });
  return client;
}

async function track<T extends { ok: number; fail: number; message?: string }>(
  job: CollectorJob,
  mode: string,
  fn: () => Promise<T>,
): Promise<T | null> {
  const run = await prisma.collectorRun.create({ data: { job, mode } });
  try {
    const r = await fn();
    const status: RunStatus = r.fail === 0 ? 'OK' : r.ok > 0 ? 'PARTIAL' : 'FAILED';
    await prisma.collectorRun.update({
      where: { id: run.id },
      data: { status, finishedAt: new Date(), okCount: r.ok, failCount: r.fail, message: r.message?.slice(0, 500) },
    });
    return r;
  } catch (e) {
    const message = (e as Error).message?.slice(0, 500) ?? 'unknown';
    await prisma.collectorRun.update({
      where: { id: run.id },
      data: { status: 'FAILED', finishedAt: new Date(), message },
    });
    log(`${job} 실패: ${message}`);
    return null;
  }
}

/** DB에 분기 데이터가 없을 때 저장된 샘플 스냅샷을 넣는다. API는 호출하지 않는다. */
export async function bootstrapFromSamples(): Promise<boolean> {
  const meta = await getMeta<QuarterlyMeta>('quarterly');
  let loaded = false;
  if (!meta) {
    if (!samplesExist()) {
      log('샘플 스냅샷이 없습니다(data/samples).');
      return false;
    }
    await track('SAMPLE_LOAD', 'SAMPLE', async () => {
      const q = readQuarterlySample();
      await storeQuarterly(q, 'SAMPLE');
      log(`샘플 분기 데이터 적재: ${q.quarter}, 상권 ${q.areas.length}곳`);
      return { ok: q.areas.length, fail: 0, message: `샘플 ${q.quarter}` };
    });
    loaded = true;
  }
  const rtMeta = await getMeta<RealtimeMeta>('realtime');
  if (!rtMeta && samplesExist()) {
    const rt = readRealtimeSample();
    await storeRealtime(rt, 'SAMPLE');
    await setMeta('realtime', {
      lastSuccessAt: rt.collectedAt,
      mode: 'SAMPLE',
      ok: rt.snapshots.length,
      failed: 0,
    } satisfies RealtimeMeta);
    log(`샘플 실시간 스냅샷 적재: ${rt.snapshots.length}곳`);
    loaded = true;
  }
  if (loaded || !(await getMeta('scores'))) await computeAndStoreScores();
  if (await bootstrapOutside()) loaded = true;
  if (await bootstrapLivingPop()) loaded = true;
  return loaded;
}

/** 서울의 다른 밤이 비어 있으면 샘플 스냅샷을 넣는다(API 호출 없음) */
async function bootstrapOutside(): Promise<boolean> {
  if ((await getMeta<OutsideMeta>('outside')) || !outsideSampleExists()) return false;
  const r = await storeOutside(readOutsideSample(), 'SAMPLE');
  log(`샘플 서울의 다른 밤 적재: 문화행사 ${r.events}건, 야경명소 ${r.spots}곳`);
  return true;
}

/** 서울의 다른 밤(문화행사·야경명소) 갱신. 두 출처 모두 실패하면 지난 값(없으면 샘플)을 그대로 쓴다 */
export async function runOutside(): Promise<void> {
  const c = getClient();
  if (!c) {
    await bootstrapOutside();
    return;
  }
  await track('OUTSIDE', 'LIVE', async () => {
    const ds = await fetchOutsideLive(c, new Date(), log);
    const got = Number(ds.bySource.CULTURE_EVENT !== null) + Number(ds.bySource.NIGHT_VIEW !== null);
    if (got === 0) throw new Error('문화행사와 야경명소를 모두 받지 못했습니다.');
    const r = await storeOutside(ds, 'LIVE');
    return { ok: got, fail: 2 - got, message: `문화행사 ${r.events}건, 야경명소 ${r.spots}곳` };
  });
  if (!(await getMeta('outside'))) await bootstrapOutside();
}

/** 생활인구가 비어 있으면 샘플 스냅샷을 넣는다(API 호출 없음) */
async function bootstrapLivingPop(): Promise<boolean> {
  if ((await getMeta<LivingPopMeta>('livingPop')) || !livingPopSampleExists()) return false;
  const n = await loadLivingPopSample();
  log(`샘플 생활인구 적재: ${n}행`);
  return true;
}

/** 서울 생활인구(행정동별, 야간 시간대) 갱신. 아직 받지 않은 날짜만 받는다 */
export async function runLivingPop(): Promise<void> {
  const c = getClient();
  if (!c) {
    await bootstrapLivingPop();
    return;
  }
  await track('LIVING_POP', 'LIVE', async () => {
    const r = await collectLivingPop(c, new Date(), log);
    return { ok: r.dates, fail: 0, message: `새로 받은 날짜 ${r.dates}일(${r.rows}행), 마지막 날짜 ${r.lastDate ?? '없음'}` };
  });
}

/** 분기 데이터 갱신. 더 새 분기가 있거나 현재 데이터가 샘플이면 실제 API로 교체한다. */
export async function runQuarterly(force = false): Promise<void> {
  const c = getClient();
  if (!c) {
    await bootstrapFromSamples();
    return;
  }
  await track('QUARTERLY', 'LIVE', async () => {
    const latest = await findLatestQuarter(c);
    if (!latest) throw new Error('분기 데이터를 찾지 못했습니다.');
    const meta = await getMeta<QuarterlyMeta>('quarterly');
    if (!force && meta && meta.mode === 'LIVE' && meta.quarter === latest) {
      return { ok: 0, fail: 0, message: `최신 분기 유지: ${latest}` };
    }
    log(`분기 데이터 수집 시작: ${latest}`);
    const ds = await fetchQuarterlyLive(c, latest, log);
    if (ds.areas.length === 0 || ds.flpop.length === 0 || ds.sales.length === 0 || ds.stores.length === 0) {
      throw new Error('분기 데이터 일부가 비어 있어 저장하지 않습니다.');
    }
    await storeQuarterly(ds, 'LIVE');
    await computeAndStoreScores();
    return { ok: ds.areas.length, fail: 0, message: `${latest} 수집 완료` };
  });
  // 실제 수집이 한 번도 성공하지 못했다면 샘플로 대체한다.
  if (!(await getMeta('quarterly'))) await bootstrapFromSamples();
}

/** 실시간 121개 장소 스냅샷 수집. */
export async function runRealtime(): Promise<void> {
  const c = getClient();
  if (!c) {
    await bootstrapFromSamples();
    return;
  }
  await track('REALTIME', 'LIVE', async () => {
    const rt = await fetchRealtimeLive(c, log);
    if (rt.snapshots.length > 0) {
      const inserted = await storeRealtime(rt, 'LIVE');
      await setMeta('realtime', {
        lastSuccessAt: rt.collectedAt,
        mode: 'LIVE',
        ok: rt.snapshots.length,
        failed: rt.failed.length,
      } satisfies RealtimeMeta);
      log(`실시간 수집: 성공 ${rt.snapshots.length}, 실패 ${rt.failed.length}, 새 스냅샷 ${inserted}`);
    }
    return {
      ok: rt.snapshots.length,
      fail: rt.failed.length,
      message: rt.failed.length ? `실패 ${rt.failed.length}곳${rt.snapshots.length === 0 ? ' (API 응답 없음, 마지막 성공 스냅샷으로 대체)' : `: ${rt.failed.slice(0, 20).join(',')}`}` : undefined,
    };
  });
}

export async function runScores(): Promise<void> {
  await track('SCORE', env.hasSeoulKey ? 'LIVE' : 'SAMPLE', async () => {
    const r = await computeAndStoreScores();
    return { ok: r?.count ?? 0, fail: 0, message: r ? `실시간 보정 적용 상권 ${r.liveApplied}곳` : '분기 데이터 없음' };
  });
}

export { log as collectorLog };
