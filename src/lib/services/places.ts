// 자리(거점·민간 공간) 등록·수정과 공공데이터 연결.

import { prisma } from '../db';
import { canCreatePlace, canManagePlace, type Actor, type Flags, type PlaceKindKey } from '../domain/permissions';
import { nearest } from '../geo';
import { deleteImage, MAX_PHOTOS_PER_PLACE } from '../upload';
import { DAMAGE_TERMS_VERSION, ServiceError } from './slots';
import { categoriesFor, type PlaceCategoryKey } from '../domain/place-categories';

/** 자리와 실시간 장소를 연결하는 최대 거리. 이보다 멀면 "실시간 데이터 미제공 지역"으로 둔다. */
export const HOTSPOT_LINK_MAX_M = 1200;
/** 자리와 상권을 연결하는 최대 거리 */
export const TRDAR_LINK_MAX_M = 1500;

/** 좌표에서 가장 가까운 상권과 실시간 장소를 찾는다. */
export async function linkPublicData(lat: number, lng: number): Promise<{ trdarCd: string | null; hotspotCd: string | null }> {
  const [areas, hotspots] = await Promise.all([
    prisma.tradeArea.findMany({ select: { trdarCd: true, lat: true, lng: true } }),
    prisma.hotspot.findMany({ select: { areaCd: true, lat: true, lng: true } }),
  ]);
  return {
    trdarCd: nearest(lat, lng, areas, TRDAR_LINK_MAX_M)?.item.trdarCd ?? null,
    hotspotCd: nearest(lat, lng, hotspots, HOTSPOT_LINK_MAX_M)?.item.areaCd ?? null,
  };
}

export interface PlaceInput {
  name: string;
  description: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  ruleNoise: string;
  ruleClosing: string;
  ruleCleanliness: string;
  ruleEtc: string | null;
  /** 현장 비상 연락처 */
  emergencyContact?: string | null;
  daytimeBusiness?: string | null;
  landlordConsent?: boolean;
  depositAmount?: number | null;
  /** 음식 유형을 열 수 있는 곳: 조리 설비가 있고 영업신고(또는 공유주방 등록)가 돼 있다 */
  kitchenReady?: boolean;
  kitchenNote?: string | null;
  category: PlaceCategoryKey;
  permitBasis: string;
}

export async function createPlace(actor: Actor, kind: PlaceKindKey, input: PlaceInput, flags: Flags) {
  const perm = canCreatePlace(actor, kind, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  if (!categoriesFor(kind).includes(input.category)) throw new ServiceError('이 계정으로는 등록할 수 없는 자리 종류예요.', 403);
  if (kind === 'PRIVATE_SPACE' && !input.landlordConsent) {
    throw new ServiceError('임대인 동의를 확인해야 공간을 등록할 수 있어요.');
  }
  const links = await linkPublicData(input.lat, input.lng);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const place = await tx.place.create({
      data: {
        kind,
        ownerId: actor.id,
        name: input.name,
        description: input.description,
        address: input.address,
        district: input.district,
        lat: input.lat,
        lng: input.lng,
        ruleNoise: input.ruleNoise,
        ruleClosing: input.ruleClosing,
        ruleCleanliness: input.ruleCleanliness,
        ruleEtc: input.ruleEtc,
        emergencyContact: input.emergencyContact ?? null,
        kitchenReady: !!input.kitchenReady,
        kitchenNote: input.kitchenReady ? (input.kitchenNote ?? null) : null,
        category: input.category,
        permitBasis: input.permitBasis,
        ...links,
        ...(kind === 'PRIVATE_SPACE'
          ? {
              daytimeBusiness: input.daytimeBusiness ?? null,
              landlordConsent: true,
              landlordConsentAt: now,
              depositAmount: input.depositAmount ?? null,
              damageTermsVersion: DAMAGE_TERMS_VERSION,
            }
          : {}),
      },
    });
    if (kind === 'PRIVATE_SPACE') {
      await tx.agreement.create({
        data: {
          kind: 'LANDLORD_CONSENT',
          stage: 'REGISTER',
          userId: actor.id,
          placeId: place.id,
          textSnapshot: '등록자는 이 공간의 야간 전대·이용에 대해 임대인의 동의를 받았음을 확인합니다.',
        },
      });
    }
    return place;
  });
}

export async function updatePlace(actor: Actor, placeId: string, input: PlaceInput, flags: Flags) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ServiceError('자리를 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  const moved = place.lat !== input.lat || place.lng !== input.lng;
  const links = moved ? await linkPublicData(input.lat, input.lng) : {};
  return prisma.place.update({
    where: { id: placeId },
    data: {
      name: input.name,
      description: input.description,
      address: input.address,
      district: input.district,
      lat: input.lat,
      lng: input.lng,
      ruleNoise: input.ruleNoise,
      ruleClosing: input.ruleClosing,
      ruleCleanliness: input.ruleCleanliness,
      ruleEtc: input.ruleEtc,
      emergencyContact: input.emergencyContact ?? null,
      kitchenReady: !!input.kitchenReady,
      kitchenNote: input.kitchenReady ? (input.kitchenNote ?? null) : null,
      category: input.category,
      permitBasis: input.permitBasis,
      ...links,
      ...(place.kind === 'PRIVATE_SPACE'
        ? { daytimeBusiness: input.daytimeBusiness ?? null, depositAmount: input.depositAmount ?? null }
        : {}),
    },
  });
}

export async function addPlacePhoto(actor: Actor, placeId: string, fileName: string, alt: string, flags: Flags) {
  const place = await prisma.place.findUnique({ where: { id: placeId }, include: { _count: { select: { photos: true } } } });
  if (!place) throw new ServiceError('자리를 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  if (place._count.photos >= MAX_PHOTOS_PER_PLACE) throw new ServiceError(`사진은 ${MAX_PHOTOS_PER_PLACE}장까지 올릴 수 있어요.`, 409);
  return prisma.placePhoto.create({ data: { placeId, fileName, alt, sortOrder: place._count.photos } });
}

export async function removePlacePhoto(actor: Actor, photoId: string, flags: Flags) {
  const photo = await prisma.placePhoto.findUnique({ where: { id: photoId }, include: { place: true } });
  if (!photo) throw new ServiceError('사진을 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, photo.place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  await prisma.placePhoto.delete({ where: { id: photoId } });
  await deleteImage(photo.fileName);
  return photo.placeId;
}
