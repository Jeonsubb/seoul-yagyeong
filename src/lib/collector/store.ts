// 수집 데이터셋을 DB에 저장하고 점수를 계산해 넣는다.

import { Prisma, type SnapshotSource } from '@prisma/client';
import { prisma } from '../db';
import { cmrclIndex, computeNightScores, congestIndex, LIVE_MAX_DISTANCE_M, type LiveSignal } from '../domain/score';
import { nearest } from '../geo';
import { HOTSPOTS } from '../seoul/hotspots';
import { NIGHT_START_HOUR } from '../time';
import type { QuarterlyDataset, RealtimeDataset } from './dataset';

export type DataMode = 'LIVE' | 'SAMPLE';

export interface QuarterlyMeta {
  quarter: string;
  fetchedAt: string;
  mode: DataMode;
  counts: { areas: number; flpop: number; sales: number; stores: number };
}

export interface RealtimeMeta {
  lastSuccessAt: string; // 수집 시각
  mode: DataMode;
  ok: number;
  failed: number;
}

export interface ScoresMeta {
  computedAt: string;
  quarter: string;
  count: number;
  liveApplied: number;
}

export async function setMeta(key: string, value: unknown) {
  const json = value as Prisma.InputJsonValue;
  await prisma.dataMeta.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const row = await prisma.dataMeta.findUnique({ where: { key } });
  return (row?.value as T) ?? null;
}

async function createManyChunked<T>(items: T[], size: number, fn: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await fn(items.slice(i, i + size));
}

/** 분기 데이터 저장. 최신 분기만 보관한다(이전 분기는 지운다). */
export async function storeQuarterly(ds: QuarterlyDataset, mode: DataMode) {
  await prisma.$transaction(
    async (tx) => {
      await tx.tradeArea.deleteMany({});
      await createManyChunked(ds.areas, 2000, (c) => tx.tradeArea.createMany({ data: c }));
      await tx.tradeAreaFlpop.deleteMany({});
      await createManyChunked(ds.flpop, 2000, (c) => tx.tradeAreaFlpop.createMany({ data: c }));
      await tx.tradeAreaSales.deleteMany({});
      await createManyChunked(ds.sales, 2000, (c) => tx.tradeAreaSales.createMany({ data: c }));
      await tx.tradeAreaStores.deleteMany({});
      await createManyChunked(ds.stores, 4000, (c) => tx.tradeAreaStores.createMany({ data: c }));
    },
    { timeout: 120000, maxWait: 20000 },
  );
  const meta: QuarterlyMeta = {
    quarter: ds.quarter,
    fetchedAt: ds.fetchedAt,
    mode,
    counts: { areas: ds.areas.length, flpop: ds.flpop.length, sales: ds.sales.length, stores: ds.stores.length },
  };
  await setMeta('quarterly', meta);
}

/** 실시간 스냅샷 저장. 같은 관측 시각의 중복은 건너뛴다. */
export async function storeRealtime(rt: RealtimeDataset, source: SnapshotSource): Promise<number> {
  const names = new Map(HOTSPOTS.map((h) => [h.areaCd, h.name]));
  for (const s of rt.snapshots) {
    const coords = s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng, coordSource: s.coordSource } : {};
    await prisma.hotspot.upsert({
      where: { areaCd: s.areaCd },
      create: { areaCd: s.areaCd, name: s.name || names.get(s.areaCd) || s.areaCd, ...coords },
      update: { name: s.name || undefined, ...coords },
    });
  }
  const res = await prisma.hotspotSnapshot.createMany({
    data: rt.snapshots.map((s) => ({
      areaCd: s.areaCd,
      source,
      observedAt: s.observedAt,
      collectedAt: new Date(rt.collectedAt),
      congestLevel: s.congestLevel,
      popMin: s.popMin,
      popMax: s.popMax,
      cmrclLevel: s.cmrclLevel,
      payCnt: s.payCnt == null ? null : Math.round(s.payCnt),
      payAmtMin: s.payAmtMin == null ? null : Math.round(s.payAmtMin),
      payAmtMax: s.payAmtMax == null ? null : Math.round(s.payAmtMax),
      cmrclAt: s.cmrclAt,
      temp: s.temp,
      sensibleTemp: s.sensibleTemp,
      precipitation: s.precipitation,
      precptType: s.precptType,
      pcpMsg: s.pcpMsg,
      skyStatus: s.skyStatus,
      pm10Index: s.pm10Index,
      weatherAt: s.weatherAt,
      // 예보는 실제 수집값만 저장한다(샘플 스냅샷의 예보로 경고를 내지 않는다)
      ...(source === 'LIVE' && s.forecast?.length ? { forecast: s.forecast as unknown as Prisma.InputJsonValue } : {}),
    })),
    skipDuplicates: true,
  });
  return res.count;
}

/** 최근 28일 야간(17~24시) 실제 수집 스냅샷을 장소별로 평균한다. */
export async function loadLiveSignalsByHotspot(now = new Date()) {
  const since = new Date(now.getTime() - 28 * 86400000);
  const rows = await prisma.$queryRaw<{ areaCd: string; congestLevel: string; cmrclLevel: string | null; n: bigint }[]>`
    SELECT "areaCd", "congestLevel", "cmrclLevel", COUNT(*) AS n
    FROM "HotspotSnapshot"
    WHERE "source" = 'LIVE'
      AND "observedAt" >= ${since}
      AND EXTRACT(HOUR FROM ("observedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Seoul')) >= ${NIGHT_START_HOUR}
    GROUP BY "areaCd", "congestLevel", "cmrclLevel"`;
  const acc = new Map<string, { n: number; c: number; m: number }>();
  for (const r of rows) {
    const ci = congestIndex(r.congestLevel);
    const mi = cmrclIndex(r.cmrclLevel);
    if (ci === null || mi === null) continue; // 둘 다 있는 표본만 쓴다
    const n = Number(r.n);
    const a = acc.get(r.areaCd) ?? { n: 0, c: 0, m: 0 };
    a.n += n;
    a.c += ci * n;
    a.m += mi * n;
    acc.set(r.areaCd, a);
  }
  return new Map([...acc].map(([cd, a]) => [cd, { samples: a.n, congestIdx: a.c / a.n, cmrclIdx: a.m / a.n }]));
}

/** DB의 최신 분기 데이터로 전체 상권 점수를 다시 계산해 교체한다. */
export async function computeAndStoreScores(now = new Date()): Promise<ScoresMeta | null> {
  const meta = await getMeta<QuarterlyMeta>('quarterly');
  if (!meta) return null;
  const [areas, flpop, sales, stores, hotspots, signals] = await Promise.all([
    prisma.tradeArea.findMany({ select: { trdarCd: true, areaSqm: true, lat: true, lng: true } }),
    prisma.tradeAreaFlpop.findMany({ where: { quarter: meta.quarter } }),
    prisma.tradeAreaSales.findMany({
      where: { quarter: meta.quarter },
      select: { trdarCd: true, industryCd: true, industryName: true, amount: true, amt1721: true, amt2124: true },
    }),
    prisma.tradeAreaStores.findMany({
      where: { quarter: meta.quarter },
      select: { trdarCd: true, industryCd: true, totalCount: true },
    }),
    prisma.hotspot.findMany(),
    loadLiveSignalsByHotspot(now),
  ]);

  const live = new Map<string, LiveSignal>();
  for (const a of areas) {
    const near = nearest(a.lat, a.lng, hotspots, LIVE_MAX_DISTANCE_M);
    if (!near) continue;
    const sig = signals.get(near.item.areaCd);
    live.set(a.trdarCd, {
      hotspotCd: near.item.areaCd,
      hotspotName: near.item.name,
      distanceM: near.distanceM,
      samples: sig?.samples ?? 0,
      congestIdx: sig?.congestIdx ?? 0,
      cmrclIdx: sig?.cmrclIdx ?? 0,
    });
  }

  const results = computeNightScores({ areas, flpop, sales, stores, live });
  await prisma.$transaction(
    async (tx) => {
      await tx.nightScore.deleteMany({});
      await createManyChunked(results, 2000, (c) =>
        tx.nightScore.createMany({
          data: c.map((r) => ({
            trdarCd: r.trdarCd,
            category: r.category,
            quarter: meta.quarter,
            score: r.score,
            baseScore: r.baseScore,
            liveAdj: r.liveAdj,
            components: r.components as unknown as Prisma.InputJsonValue,
            computedAt: now,
          })),
        }),
      );
    },
    { timeout: 60000 },
  );
  const out: ScoresMeta = {
    computedAt: now.toISOString(),
    quarter: meta.quarter,
    count: results.length,
    liveApplied: results.filter((r) => r.category === 'ALL' && r.components.live?.applied).length,
  };
  await setMeta('scores', out);
  return out;
}
