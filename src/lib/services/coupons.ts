// 골목 상점 쿠폰의 DB 처리: 참여 상점 등록(호스트), 쿠폰 발급·조회·사용 확인(시민과 가게).
// 규칙은 src/lib/domain/coupon.ts에 있다. 쿠폰은 방문 확인을 남긴 기기에만, 방문 확인 한 번에 한 장 발급한다.

import type { ShopCategory } from '@prisma/client';
import { prisma } from '../db';
import { couponExpiry, couponState, newCouponCode } from '../domain/coupon';
import { canManagePlace, type Actor, type Flags } from '../domain/permissions';
import type { Locale } from '../i18n/config';
import { t } from '../i18n/translate';
import { deviceHashFor, findCheckinTarget } from './outcomes';
import { ServiceError } from './slots';

/** 시민에게 보이는 참여 상점(사용 확인 번호는 싣지 않는다) */
export function shopShape(s: { id: string; name: string; category: ShopCategory; benefit: string; address: string | null; isSample: boolean }) {
  return { id: s.id, name: s.name, category: s.category, benefit: s.benefit, address: s.address, isSample: s.isSample };
}

/** 거점의 참여 상점(쿠폰을 받을 수 있는 가게) */
export async function shopsOfPlace(placeId: string) {
  const shops = await prisma.partnerShop.findMany({ where: { placeId, active: true }, orderBy: { createdAt: 'asc' } });
  return shops.map(shopShape);
}

function couponShape(c: { code: string; benefit: string; issuedAt: Date; expiresAt: Date; redeemedAt: Date | null; isSample: boolean; shop: { id: string; name: string; category: ShopCategory; address: string | null; place: { name: string } } }, now: Date) {
  return {
    code: c.code,
    /** ACTIVE 쓸 수 있음 | REDEEMED 사용함 | EXPIRED 기한이 지남 */
    state: couponState(c, now),
    benefit: c.benefit,
    shop: { id: c.shop.id, name: c.shop.name, category: c.shop.category, address: c.shop.address },
    placeName: c.shop.place.name,
    issuedAt: c.issuedAt,
    expiresAt: c.expiresAt,
    redeemedAt: c.redeemedAt,
    sample: c.isSample,
  };
}

const withShop = { shop: { select: { id: true, name: true, category: true, address: true, pin: true, place: { select: { name: true } } } } } as const;

/**
 * 방문 확인을 남긴 기기에 쿠폰을 발급한다. 같은 방문 확인으로 다시 요청하면 처음 받은 쿠폰을 그대로 돌려준다(already).
 * code는 방문 확인 코드, token은 방문 확인 때 보낸 기기 값이다.
 */
export async function issueCoupon(code: string, token: string, shopId: string, now = new Date(), locale: Locale = 'ko') {
  const target = await findCheckinTarget(code);
  if (!target) throw new ServiceError(t(locale, 'checkin.error.notFound'), 404);
  const { slot } = target;
  const deviceHash = deviceHashFor(slot.id, token);
  const checkin = await prisma.checkin.findUnique({ where: { slotId_deviceHash: { slotId: slot.id, deviceHash } }, select: { id: true } });
  if (!checkin) throw new ServiceError(t(locale, 'coupon.error.noCheckin'), 409);

  const existing = await prisma.coupon.findUnique({ where: { slotId_deviceHash: { slotId: slot.id, deviceHash } }, include: withShop });
  if (existing) return { ...couponShape(existing, now), already: true };

  const shop = await prisma.partnerShop.findUnique({ where: { id: shopId } });
  if (!shop || !shop.active || shop.placeId !== slot.placeId) throw new ServiceError(t(locale, 'coupon.error.shop'), 409);
  for (let attempt = 0; ; attempt++) {
    try {
      const created = await prisma.coupon.create({
        data: { code: newCouponCode(), shopId: shop.id, slotId: slot.id, deviceHash, benefit: shop.benefit, expiresAt: couponExpiry(now), isSample: target.sample || shop.isSample },
        include: withShop,
      });
      return { ...couponShape(created, now), already: false };
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e;
      // 같은 방문 확인으로 동시에 눌렀으면 먼저 만들어진 쿠폰을 돌려준다. 코드가 겹쳤으면 다시 만든다
      const raced = await prisma.coupon.findUnique({ where: { slotId_deviceHash: { slotId: slot.id, deviceHash } }, include: withShop });
      if (raced) return { ...couponShape(raced, now), already: true };
      if (attempt >= 4) throw e;
    }
  }
}

/** 쿠폰 한 장의 지금 상태. 없으면 null */
export async function couponView(code: string, now = new Date()) {
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;
  const c = await prisma.coupon.findUnique({ where: { code }, include: withShop });
  return c ? couponShape(c, now) : null;
}

/** 사용 확인: 가게 직원이 손님 화면에 가게 번호 4자리를 입력한다. 한 번만 쓸 수 있다. */
export async function redeemCoupon(code: string, pin: string, now = new Date(), locale: Locale = 'ko') {
  const c = /^[A-Z0-9]{6}$/.test(code) ? await prisma.coupon.findUnique({ where: { code }, include: withShop }) : null;
  if (!c) throw new ServiceError(t(locale, 'coupon.error.notFound'), 404);
  const state = couponState(c, now);
  if (state === 'REDEEMED') throw new ServiceError(t(locale, 'coupon.error.used'), 409);
  if (state === 'EXPIRED') throw new ServiceError(t(locale, 'coupon.error.expired'), 409);
  if (c.shop.pin !== pin) throw new ServiceError(t(locale, 'coupon.error.pin'), 400);
  // 동시에 두 번 눌러도 한 번만 사용 처리된다
  const done = await prisma.coupon.updateMany({ where: { id: c.id, redeemedAt: null }, data: { redeemedAt: now } });
  if (done.count === 0) throw new ServiceError(t(locale, 'coupon.error.used'), 409);
  return couponShape({ ...c, redeemedAt: now }, now);
}

// ── 호스트: 참여 상점 ──

export interface ShopInput {
  name: string;
  category: ShopCategory;
  benefit: string;
  address: string | null;
  pin: string;
  active?: boolean;
}

async function managedPlace(actor: Actor, placeId: string, flags: Flags) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ServiceError('자리를 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  return place;
}

export const MAX_SHOPS_PER_PLACE = 30;

/** 참여 상점을 등록한다. 예시 거점에 등록한 상점은 예시로 표시된다. */
export async function createShop(actor: Actor, placeId: string, input: ShopInput, flags: Flags) {
  const place = await managedPlace(actor, placeId, flags);
  if ((await prisma.partnerShop.count({ where: { placeId } })) >= MAX_SHOPS_PER_PLACE) throw new ServiceError(`참여 상점은 거점마다 ${MAX_SHOPS_PER_PLACE}곳까지 등록할 수 있어요.`, 409);
  return prisma.partnerShop.create({ data: { placeId, name: input.name, category: input.category, benefit: input.benefit, address: input.address, pin: input.pin, active: input.active ?? true, isSample: place.isSample } });
}

/** 참여 상점을 고친다(혜택, 사용 확인 번호, 쿠폰을 받을지). 이미 발급한 쿠폰의 혜택 문구는 바뀌지 않는다. */
export async function updateShop(actor: Actor, shopId: string, input: ShopInput, flags: Flags) {
  const shop = await prisma.partnerShop.findUnique({ where: { id: shopId } });
  if (!shop) throw new ServiceError('참여 상점을 찾을 수 없어요.', 404);
  await managedPlace(actor, shop.placeId, flags);
  return prisma.partnerShop.update({ where: { id: shopId }, data: { name: input.name, category: input.category, benefit: input.benefit, address: input.address, pin: input.pin, active: input.active ?? shop.active } });
}

/** 호스트가 보는 참여 상점 목록: 사용 확인 번호와 발급·사용 쿠폰 수 */
export async function manageShops(placeId: string) {
  const [shops, issued, redeemed] = await Promise.all([
    prisma.partnerShop.findMany({ where: { placeId }, orderBy: { createdAt: 'asc' } }),
    prisma.coupon.groupBy({ by: ['shopId'], where: { shop: { placeId } }, _count: { _all: true } }),
    prisma.coupon.groupBy({ by: ['shopId'], where: { shop: { placeId }, redeemedAt: { not: null } }, _count: { _all: true } }),
  ]);
  const count = (rows: typeof issued, id: string) => rows.find((r) => r.shopId === id)?._count._all ?? 0;
  return shops.map((s) => ({ ...shopShape(s), pin: s.pin, active: s.active, issued: count(issued, s.id), redeemed: count(redeemed, s.id) }));
}

/** 슬롯 하나에서 발급하고 사용한 쿠폰 수 */
export async function slotCouponCounts(slotId: string): Promise<{ issued: number; redeemed: number }> {
  const [issued, redeemed] = await Promise.all([prisma.coupon.count({ where: { slotId } }), prisma.coupon.count({ where: { slotId, redeemedAt: { not: null } } })]);
  return { issued, redeemed };
}
