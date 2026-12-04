// 서류 확인: 제출, 조회, 운영자의 승인·반려.
// 서류 이미지는 비공개 폴더에 두고 /api/verifications/{id}/file에서 올린 사람과 운영자에게만 보여 준다.

import { prisma } from '../db';
import { canManagePlace, type Actor, type Flags } from '../domain/permissions';
import { subjectKey, VERIFICATION_KINDS, type VerificationKindKey } from '../domain/verification';
import { deleteImage, DOCS_SUBDIR, readImage } from '../upload';
import { notify } from './notify';
import { ServiceError } from './slots';

/** 서류를 낸다. 같은 대상·종류의 건이 있으면 새 서류로 바꾸고 확인 대기로 되돌린다. */
export async function submitVerification(actor: Actor, input: { kind: VerificationKindKey; placeId: string | null; fileName: string; note: string | null }, flags: Flags) {
  const meta = VERIFICATION_KINDS[input.kind];
  let subjectId = actor.id;
  if (meta.for === 'place') {
    if (!input.placeId) throw new ServiceError('거점을 찾을 수 없어요.', 404);
    const place = await prisma.place.findUnique({ where: { id: input.placeId } });
    if (!place) throw new ServiceError('거점을 찾을 수 없어요.', 404);
    const perm = canManagePlace(actor, place, flags);
    if (!perm.ok) throw new ServiceError(perm.reason, 403);
    subjectId = place.id;
  } else if (actor.role !== 'OPERATOR') {
    throw new ServiceError('셀러 계정으로만 낼 수 있는 서류예요.', 403);
  }
  const key = subjectKey(input.kind, subjectId);
  const prev = await prisma.verification.findUnique({ where: { subjectKey: key }, select: { fileName: true } });
  const data = { kind: input.kind, userId: actor.id, placeId: meta.for === 'place' ? subjectId : null, fileName: input.fileName, note: input.note, status: 'PENDING' as const, reviewNote: null, reviewedById: null, reviewedAt: null, isSample: false };
  const row = await prisma.verification.upsert({ where: { subjectKey: key }, create: { subjectKey: key, ...data }, update: data });
  if (prev?.fileName && prev.fileName !== input.fileName) await deleteImage(prev.fileName, DOCS_SUBDIR);
  return row;
}

/** 서류 이미지를 읽는다. 올린 사람과 운영자만 볼 수 있다. 권한이 없으면 있는지 없는지도 알려 주지 않고 null을 돌려준다. */
export async function readVerificationFile(actor: Actor, id: string): Promise<Buffer | null> {
  const v = await prisma.verification.findUnique({ where: { id }, select: { userId: true, fileName: true } });
  if (!v || !v.fileName || (actor.role !== 'ADMIN' && v.userId !== actor.id)) return null;
  return readImage(v.fileName, DOCS_SUBDIR);
}

/** 운영자의 승인·반려. 올린 사람에게 알린다. */
export async function reviewVerification(actor: Actor, id: string, decision: 'APPROVED' | 'REJECTED', reviewNote: string | null, now = new Date()) {
  if (actor.role !== 'ADMIN') throw new ServiceError('운영자만 할 수 있어요.');
  const v = await prisma.verification.findUnique({ where: { id } });
  if (!v) throw new ServiceError('서류를 찾을 수 없어요.');
  if (decision === 'REJECTED' && !reviewNote) throw new ServiceError('반려 사유를 적어 주세요.');
  const label = VERIFICATION_KINDS[v.kind].label;
  await prisma.$transaction(async (tx) => {
    await tx.verification.update({ where: { id }, data: { status: decision, reviewNote: decision === 'REJECTED' ? reviewNote : null, reviewedById: actor.id, reviewedAt: now } });
    await notify(tx, {
      userId: v.userId,
      type: 'VERIFICATION_REVIEWED',
      title: decision === 'APPROVED' ? `${label} 서류가 확인됐어요` : `${label} 서류가 반려됐어요`,
      body: decision === 'APPROVED' ? VERIFICATION_KINDS[v.kind].unlocks : `사유: ${reviewNote}`,
      href: v.placeId ? `/manage/places/${v.placeId}/edit` : '/operator/profile',
    });
  });
}

export type VerificationMap = Partial<Record<VerificationKindKey, { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewNote: string | null; note: string | null; hasFile: boolean; isSample: boolean }>>;

async function mapOf(keys: string[]): Promise<Map<string, NonNullable<VerificationMap[VerificationKindKey]>>> {
  const rows = await prisma.verification.findMany({ where: { subjectKey: { in: keys } } });
  return new Map(rows.map((r) => [r.subjectKey, { id: r.id, status: r.status, reviewNote: r.reviewNote, note: r.note, hasFile: !!r.fileName, isSample: r.isSample }]));
}

/** 한 대상(거점 또는 셀러)의 서류 상태 */
export async function verificationsOf(subjectId: string, kinds: VerificationKindKey[]): Promise<VerificationMap> {
  const m = await mapOf(kinds.map((k) => subjectKey(k, subjectId)));
  const out: VerificationMap = {};
  for (const k of kinds) {
    const v = m.get(subjectKey(k, subjectId));
    if (v) out[k] = v;
  }
  return out;
}

/** 확인이 끝났는가 */
export async function isVerified(kind: VerificationKindKey, subjectId: string): Promise<boolean> {
  const v = await prisma.verification.findUnique({ where: { subjectKey: subjectKey(kind, subjectId) }, select: { status: true } });
  return v?.status === 'APPROVED';
}

/** 여러 대상 중 확인이 끝난 대상의 id */
export async function verifiedIds(kind: VerificationKindKey, subjectIds: string[]): Promise<Set<string>> {
  if (subjectIds.length === 0) return new Set();
  const rows = await prisma.verification.findMany({ where: { subjectKey: { in: subjectIds.map((id) => subjectKey(kind, id)) }, status: 'APPROVED' }, select: { subjectKey: true } });
  return new Set(rows.map((r) => r.subjectKey.slice(kind.length + 1)));
}
