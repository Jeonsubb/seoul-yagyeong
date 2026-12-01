// 콘텐츠 유형. 1단계에서는 음식(FOOD)을 "준비 중"으로 비활성화한다(식품위생법상 영업신고·시설 기준 검토 필요).

export type ContentTypeKey = 'PERFORMANCE' | 'CLASS' | 'EXHIBITION' | 'GOODS' | 'EXPERIENCE' | 'FOOD';

export const CONTENT_TYPES: { key: ContentTypeKey; label: string; emoji: string; desc: string }[] = [
  { key: 'PERFORMANCE', label: '공연', emoji: '🎤', desc: '버스킹, 마술, 낭독 등' },
  { key: 'CLASS', label: '클래스', emoji: '🎨', desc: '원데이 클래스, 워크숍' },
  { key: 'EXHIBITION', label: '전시', emoji: '🖼️', desc: '작품·사진 전시' },
  { key: 'GOODS', label: '물품 판매', emoji: '🛍️', desc: '플리마켓, 수공예품, 팝업' },
  { key: 'EXPERIENCE', label: '체험', emoji: '🔮', desc: '게임, 타로, 포토부스 등' },
  { key: 'FOOD', label: '음식', emoji: '🍢', desc: '조리·판매 (준비 중)' },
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
