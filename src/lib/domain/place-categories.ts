// 자리의 종류. 실제로 밤에 운영자를 모집하는 곳을 기준으로 나눴다.
//  - 야시장·야장: 서울시와 자치구, 상인회가 이미 셀러와 푸드트럭을 공모로 뽑아 운영한다(밤도깨비야시장, 달빛야장).
//  - 상점가·골목: 골목형상점가와 전통시장의 공용 자리.
//  - 광장·공원: 사용 승인을 받은 공공 공간.
//  - 문 닫은 가게: 저녁에 닫는 카페·식당·공방의 쉬는 시간(2단계, 임대인 동의 필요).
// 사무실처럼 밤에 외부인을 들이기 어려운 공간은 넣지 않았다.

export type PlaceCategoryKey = 'NIGHT_MARKET' | 'SHOPPING_STREET' | 'PUBLIC_SPACE' | 'CLOSED_SHOP';

export const PLACE_CATEGORIES: { key: PlaceCategoryKey; label: string; desc: string; permitHint: string }[] = [
  { key: 'NIGHT_MARKET', label: '야시장·야장', desc: '상인회나 자치구가 여는 야간 행사 구역', permitHint: '예: 구청 승인 야장 구역, 상인회 운영' },
  { key: 'SHOPPING_STREET', label: '상점가·골목', desc: '골목형상점가, 전통시장의 공용 자리', permitHint: '예: 상인회 자체 운영 구역' },
  { key: 'PUBLIC_SPACE', label: '광장·공원', desc: '사용 승인을 받은 공공 공간', permitHint: '예: 구청 도로점용 허가, 공원 사용 승인' },
  { key: 'CLOSED_SHOP', label: '문 닫은 가게', desc: '저녁에 닫는 카페·식당·공방의 쉬는 시간', permitHint: '예: 임대인 동의, 영업주 본인 운영' },
];

export const PLACE_CATEGORY_LABEL = Object.fromEntries(PLACE_CATEGORIES.map((c) => [c.key, c.label])) as Record<PlaceCategoryKey, string>;

/** 등록할 수 있는 종류: 거점은 앞의 세 가지, 민간 공간(2단계)은 문 닫은 가게 */
export function categoriesFor(kind: 'HUB' | 'PRIVATE_SPACE'): PlaceCategoryKey[] {
  return kind === 'PRIVATE_SPACE' ? ['CLOSED_SHOP'] : ['NIGHT_MARKET', 'SHOPPING_STREET', 'PUBLIC_SPACE'];
}
