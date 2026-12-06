// 운영 안전장치의 DB 처리: 예보로 보는 날씨 경고, 참석 확인·도착 확인·노쇼 표시,
// 그리고 수집기가 1분마다 도는 알림(날씨 경고, 참석 확인 요청, 참석 확인 누락).
// 판정 규칙은 src/lib/domain/run-safety.ts의 순수 함수에 있다.

import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { canManagePlace, type Actor, type Flags } from '../domain/permissions';
import {
  canArrive,
  canMarkNoShow,
  canReconfirm,
  RAIN_PLAN_LABEL,
  RECONFIRM_MISSING_MS,
  RECONFIRM_OPENS_MS,
  reliability,
  safetyText,
  WEATHER_ALERT_WINDOW_MS,
  weatherAlert,
  type ForecastHour,
  type RainPlanKey,
  type WeatherAlert,
} from '../domain/run-safety';
import { formatKstRange } from '../time';
import { notify, type NotifyInput } from './notify';
import { latestSnapshots } from './queries';
import { ServiceError } from './slots';

/** 예보를 믿고 쓸 수 있는 스냅샷의 나이. 이보다 오래된 예보로는 경고를 내지 않는다 */
export const FORECAST_FRESH_MS = 3 * 3_600_000;

/** DB에 저장한 예보(JSON)를 읽는다. 모양이 맞지 않는 칸은 버린다 */
export function forecastOf(json: Prisma.JsonValue | null | undefined): ForecastHour[] {
  if (!Array.isArray(json)) return [];
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return json.flatMap((h) => {
    if (!h || typeof h !== 'object' || Array.isArray(h)) return [];
    const r = h as Record<string, unknown>;
    return typeof r.at === 'string' ? [{ at: r.at, temp: num(r.temp), rainChance: num(r.rainChance), precptType: text(r.precptType), sky: text(r.sky) }] : [];
  });
}

export interface AlertSlot {
  id: string;
  startAt: Date;
  endAt: Date;
  status: string;
  hotspotCd: string | null;
}

/**
 * 확정됐고 24시간 안에 시작하는(또는 지금 열려 있는) 슬롯의 날씨 경고.
 * 거점에 연결된 실시간 장소의 실제 수집 예보만 쓴다. 샘플 스냅샷이나 오래된 예보로는 경고를 내지 않는다.
 */
export async function weatherAlertsFor(slots: AlertSlot[], now = new Date()): Promise<Map<string, WeatherAlert>> {
  const out = new Map<string, WeatherAlert>();
  const due = slots.filter((s) => s.status === 'CONFIRMED' && s.hotspotCd && s.endAt.getTime() > now.getTime() && s.startAt.getTime() - now.getTime() <= WEATHER_ALERT_WINDOW_MS);
  if (due.length === 0) return out;
  const live = await latestSnapshots(due.map((s) => s.hotspotCd!), now);
  for (const s of due) {
    const st = live.get(s.hotspotCd!);
    if (!st || st.source !== 'LIVE' || now.getTime() - st.snapshot.observedAt.getTime() > FORECAST_FRESH_MS) continue;
    const alert = weatherAlert(forecastOf(st.snapshot.forecast), s.startAt, s.endAt);
    if (alert) out.set(s.id, alert);
  }
  return out;
}

/** 셀러별 출석 기록: 끝난 운영 수와 그 가운데 노쇼 수. sample은 예시 운영만(true) 또는 실제 운영만(false) 센다 */
export async function reliabilityOf(operatorIds: string[], sample: boolean, now = new Date()): Promise<Map<string, { runs: number; noShows: number }>> {
  const ids = [...new Set(operatorIds)];
  const out = new Map<string, { runs: number; noShows: number }>();
  if (ids.length === 0) return out;
  const rows = await prisma.application.findMany({
    where: { operatorId: { in: ids }, status: 'ACCEPTED', slot: sample ? { OR: [{ isSample: true }, { place: { isSample: true } }] } : { isSample: false, place: { isSample: false } } },
    select: { operatorId: true, noShowAt: true, slot: { select: { endAt: true, status: true } } },
  });
  for (const id of ids) out.set(id, reliability(rows.filter((r) => r.operatorId === id).map((r) => ({ endAt: r.slot.endAt, status: r.slot.status, noShowAt: r.noShowAt })), now));
  return out;
}

// ── 셀러: 참석 확인, 도착 확인 ──

async function loadMyRun(actor: Actor, slotId: string) {
  const app = await prisma.application.findUnique({
    where: { slotId_operatorId: { slotId, operatorId: actor.id } },
    include: { slot: { include: { place: { select: { id: true, name: true, ownerId: true } } } } },
  });
  if (!app || app.status !== 'ACCEPTED') throw new ServiceError('확정된 내 일정이 아니에요.', 403);
  return app;
}

/** 참석 확인: 시작 24시간 전부터, 확정된 셀러 본인이 한다. 호스트에게 알린다. 이미 했으면 그대로 돌려준다. */
export async function reconfirmAttendance(actor: Actor, slotId: string, now = new Date()) {
  const app = await loadMyRun(actor, slotId);
  if (app.reconfirmedAt) return { reconfirmedAt: app.reconfirmedAt };
  if (!canReconfirm(app, app.slot, now)) throw new ServiceError('참석 확인은 시작 24시간 전부터 할 수 있어요.', 409);
  await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id: app.id }, data: { reconfirmedAt: now } });
    await notify(tx, {
      userId: app.slot.place.ownerId,
      type: 'ATTENDANCE_RECONFIRMED',
      title: '셀러가 참석을 확인했어요',
      body: `${app.slot.place.name} · ${app.slot.title} (${formatKstRange(app.slot.startAt, app.slot.endAt)}) "${app.title}"`,
      href: `/manage/slots/${slotId}`,
    });
  });
  return { reconfirmedAt: now };
}

/**
 * 도착 확인: 시작 2시간 전부터 끝날 때까지, 현장 안전 점검 항목을 모두 확인하고 한다.
 * 점검한 항목의 원문을 동의 기록(SAFETY_CHECK)으로 남기고 호스트에게 알린다.
 */
export async function arriveAtSlot(actor: Actor, slotId: string, safetyChecked: boolean, now = new Date()) {
  const app = await loadMyRun(actor, slotId);
  if (app.arrivedAt) return { arrivedAt: app.arrivedAt };
  if (app.noShowAt) throw new ServiceError('호스트가 노쇼로 기록한 일정이에요. 호스트에게 알려 주세요.', 409);
  if (!canArrive(app, app.slot, now)) throw new ServiceError('도착 확인은 시작 2시간 전부터 끝날 때까지 할 수 있어요.', 409);
  if (!safetyChecked) throw new ServiceError('안전 점검 항목을 모두 확인해 주세요.', 400);
  await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id: app.id }, data: { arrivedAt: now, reconfirmedAt: app.reconfirmedAt ?? now } });
    await tx.agreement.create({
      data: { kind: 'SAFETY_CHECK', stage: 'ARRIVE', userId: actor.id, placeId: app.slot.place.id, slotId, applicationId: app.id, textSnapshot: safetyText(app.contentType) },
    });
    await notify(tx, {
      userId: app.slot.place.ownerId,
      type: 'SELLER_ARRIVED',
      title: '셀러가 도착했어요',
      body: `${app.slot.place.name} · ${app.slot.title} "${app.title}" 현장 안전 점검을 마쳤어요.`,
      href: `/manage/slots/${slotId}`,
    });
  });
  return { arrivedAt: now };
}

// ── 호스트: 노쇼 표시 ──

/** 노쇼 표시와 취소. 시작하고 30분이 지났는데 도착 확인이 없을 때만 표시할 수 있다. 셀러에게 알린다. */
export async function markNoShow(actor: Actor, slotId: string, noShow: boolean, flags: Flags, now = new Date()) {
  const slot = await prisma.slot.findUnique({ where: { id: slotId }, include: { place: true, applications: { where: { status: 'ACCEPTED' }, take: 1 } } });
  if (!slot) throw new ServiceError('슬롯을 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, slot.place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  const app = slot.applications[0];
  if (!app) throw new ServiceError('확정된 셀러가 없어요.', 409);
  if (noShow === !!app.noShowAt) return { noShowAt: app.noShowAt };
  if (noShow && !canMarkNoShow(app, slot, now)) throw new ServiceError('시작하고 30분이 지났는데 도착 확인이 없을 때만 노쇼로 기록할 수 있어요.', 409);
  const noShowAt = noShow ? now : null;
  await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id: app.id }, data: { noShowAt } });
    await notify(tx, {
      userId: app.operatorId,
      type: noShow ? 'NO_SHOW_MARKED' : 'NO_SHOW_CLEARED',
      title: noShow ? '노쇼로 기록됐어요' : '노쇼 기록이 지워졌어요',
      body: noShow ? `${slot.place.name} · ${slot.title}에 오지 않은 것으로 기록됐어요. 사실과 다르면 호스트에게 알려 주세요.` : `${slot.place.name} · ${slot.title}의 노쇼 기록을 호스트가 지웠어요.`,
      href: `/slots/${slotId}`,
    });
  });
  return { noShowAt };
}

// ── 수집기: 1분마다 도는 알림 ──

function weatherTitle(a: WeatherAlert): string {
  return a.kind === 'COLD' ? '운영 시간에 한파 예보가 있어요' : a.kind === 'SNOW' ? '운영 시간에 눈 예보가 있어요' : '운영 시간에 비 예보가 있어요';
}

function weatherBody(a: WeatherAlert, rainPlan: RainPlanKey | null): string {
  if (a.kind === 'COLD') return `최저 ${a.temp}℃ 예보예요. 난방과 방한 준비를 확인해 주세요.`;
  const chance = a.rainChance != null ? `강수확률 ${a.rainChance}%. ` : '';
  return `${chance}${rainPlan ? `우천 계획: ${RAIN_PLAN_LABEL[rainPlan]}.` : '우천 계획을 서로 확인해 주세요.'}`;
}

/**
 * 24시간 안에 시작하는 확정 슬롯을 보고 알림을 만든다. 같은 사람에게 같은 슬롯의 같은 알림은 한 번만 보낸다.
 *  - WEATHER_ALERT: 운영 시간에 비·눈·한파 예보(호스트와 셀러)
 *  - RECONFIRM_REQUEST: 참석 확인 요청(셀러)
 *  - RECONFIRM_MISSING: 시작 3시간 전까지 참석 확인이 없음(호스트)
 */
export async function runOpsAlerts(now = new Date()): Promise<{ weather: number; reconfirm: number; missing: number }> {
  const slots = await prisma.slot.findMany({
    where: { status: 'CONFIRMED', startAt: { gt: now, lte: new Date(now.getTime() + RECONFIRM_OPENS_MS) } },
    include: { place: { select: { name: true, ownerId: true, hotspotCd: true } }, applications: { where: { status: 'ACCEPTED' }, take: 1 } },
  });
  const count = { weather: 0, reconfirm: 0, missing: 0 };
  if (slots.length === 0) return count;

  const sellerHref = (id: string) => `/slots/${id}`;
  const hostHref = (id: string) => `/manage/slots/${id}`;
  const types = ['WEATHER_ALERT', 'RECONFIRM_REQUEST', 'RECONFIRM_MISSING'];
  const sent = await prisma.notification.findMany({
    where: { type: { in: types }, href: { in: slots.flatMap((s) => [sellerHref(s.id), hostHref(s.id)]) } },
    select: { userId: true, type: true, href: true },
  });
  const seen = new Set(sent.map((n) => `${n.userId}|${n.type}|${n.href}`));
  const items: NotifyInput[] = [];
  const push = (n: NotifyInput, key: keyof typeof count) => {
    const k = `${n.userId}|${n.type}|${n.href}`;
    if (seen.has(k)) return;
    seen.add(k);
    items.push(n);
    count[key]++;
  };

  const alerts = await weatherAlertsFor(slots.map((s) => ({ id: s.id, startAt: s.startAt, endAt: s.endAt, status: s.status, hotspotCd: s.place.hotspotCd })), now);
  for (const s of slots) {
    const app = s.applications[0];
    const head = `${s.place.name} · ${s.title} (${formatKstRange(s.startAt, s.endAt)})`;
    const alert = alerts.get(s.id);
    if (alert) {
      const body = `${head} ${weatherBody(alert, s.rainPlan)}`;
      push({ userId: s.place.ownerId, type: 'WEATHER_ALERT', title: weatherTitle(alert), body, href: hostHref(s.id) }, 'weather');
      if (app) push({ userId: app.operatorId, type: 'WEATHER_ALERT', title: weatherTitle(alert), body, href: sellerHref(s.id) }, 'weather');
    }
    if (!app || app.arrivedAt || app.reconfirmedAt) continue;
    push({ userId: app.operatorId, type: 'RECONFIRM_REQUEST', title: '곧 열리는 일정, 참석을 확인해 주세요', body: `${head} 참석 확인을 눌러 호스트에게 알려 주세요.`, href: sellerHref(s.id) }, 'reconfirm');
    if (s.startAt.getTime() - now.getTime() <= RECONFIRM_MISSING_MS)
      push({ userId: s.place.ownerId, type: 'RECONFIRM_MISSING', title: '셀러가 아직 참석을 확인하지 않았어요', body: `${head} "${app.title}" 셀러에게 연락해 보세요.`, href: hostHref(s.id) }, 'missing');
  }
  if (items.length) await notify(prisma, items);
  return count;
}
