// 서류 확인의 순수 규칙. 누가 어떤 서류를 내고, 확인되면 무엇이 열리는지를 정한다.

export type VerificationKindKey = 'PLACE_PERMIT' | 'PLACE_KITCHEN' | 'OPERATOR_BUSINESS' | 'OPERATOR_FOOD';
export type VerificationStatusKey = 'PENDING' | 'APPROVED' | 'REJECTED';

export const VERIFICATION_KINDS: Record<VerificationKindKey, { label: string; doc: string; for: 'place' | 'operator'; unlocks: string }> = {
  PLACE_PERMIT: { label: '운영 근거', doc: '점용 허가서, 상인회 확인서 등', for: 'place', unlocks: '운영자에게 "운영 근거 확인됨"으로 보여요' },
  PLACE_KITCHEN: { label: '음식 가능', doc: '공유주방 운영업 등록증 또는 푸드트럭 영업 허용 근거', for: 'place', unlocks: '슬롯에서 음식 유형을 열 수 있어요' },
  OPERATOR_BUSINESS: { label: '사업자등록', doc: '사업자등록증', for: 'operator', unlocks: '지원서에 "사업자 확인됨"으로 보여요' },
  OPERATOR_FOOD: { label: '영업신고', doc: '영업신고증과 건강진단결과서', for: 'operator', unlocks: '음식 유형으로 지원할 수 있어요' },
};

export const VERIFICATION_STATUS_LABEL: Record<VerificationStatusKey, string> = { PENDING: '확인 대기', APPROVED: '확인됨', REJECTED: '반려' };

/** 대상과 종류마다 한 건만 두기 위한 키 */
export function subjectKey(kind: VerificationKindKey, subjectId: string): string {
  return `${kind}:${subjectId}`;
}

export const isApproved = (v: { status: VerificationStatusKey } | null | undefined): boolean => v?.status === 'APPROVED';
