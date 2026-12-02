// 콘텐츠 유형. 음식(FOOD)은 공유주방 등록 또는 영업신고가 된 자리에서만 열 수 있다.

export type ContentTypeKey = 'PERFORMANCE' | 'CLASS' | 'EXHIBITION' | 'GOODS' | 'EXPERIENCE' | 'FOOD' | 'TOUR';

// 순서: 야간 소비로 바로 이어지는 유형(마켓, 음식)을 앞에 두고, 사람을 모으는 유형(공연, 전시)을 뒤에 둔다.
export const CONTENT_TYPES: { key: ContentTypeKey; label: string; emoji: string; desc: string }[] = [
  { key: 'GOODS', label: '마켓·팝업', emoji: '🛍️', desc: '핸드메이드, 빈티지, 굿즈, 브랜드 팝업' },
  { key: 'FOOD', label: '음식', emoji: '🍢', desc: '푸드트럭, 야식 팝업 (영업신고·공유주방 필요)' },
  { key: 'CLASS', label: '클래스', emoji: '🎨', desc: '원데이 클래스, 워크숍' },
  { key: 'EXPERIENCE', label: '체험', emoji: '🔮', desc: '게임, 타로, 포토부스 등' },
  { key: 'TOUR', label: '투어·모임', emoji: '🚶', desc: '야간 골목 투어, 러닝, 북토크' },
  { key: 'PERFORMANCE', label: '공연', emoji: '🎤', desc: '버스킹, 마술, 낭독 등' },
  { key: 'EXHIBITION', label: '전시', emoji: '🖼️', desc: '작품·사진 전시' },
];

export const CONTENT_TYPE_LABEL = Object.fromEntries(CONTENT_TYPES.map((c) => [c.key, c.label])) as Record<
  ContentTypeKey,
  string
>;

export function isContentTypeKey(v: unknown): v is ContentTypeKey {
  return typeof v === 'string' && CONTENT_TYPES.some((c) => c.key === v);
}

/** 지금 선택할 수 있는 유형인지. FOOD는 플래그가 켜져야만 가능하다. */
export function isContentTypeEnabled(key: ContentTypeKey, flags: { foodContent: boolean }): boolean {
  return key !== 'FOOD' || flags.foodContent;
}

export function enabledContentTypes(flags: { foodContent: boolean }): ContentTypeKey[] {
  return CONTENT_TYPES.map((c) => c.key).filter((k) => isContentTypeEnabled(k, flags));
}
