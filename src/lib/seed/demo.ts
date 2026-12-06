// 예시(시드) 데이터. 여기서 만드는 모든 행은 isSample = true 이고 화면에 "예시 데이터"로 표시된다.
// 거점 이름은 현재 선정된 달빛야장 6곳의 이름을 쓰지만, 소개·규칙·일정·셀러는 모두 지어낸 예시다.

import type { ContentType, FeeType, Prisma, SlotStatus } from '@prisma/client';
import { hashPassword } from '../auth/password';
import { prisma } from '../db';
import { DAMAGE_TERMS_VERSION, rulesText } from '../services/slots';
import { linkPublicData } from '../services/places';
import { addDaysKst, fromKst, kstDateStr, kstParts } from '../time';

export const DEMO_PASSWORD = 'yagyeong1234';

export const DEMO_ACCOUNTS = [
  { email: 'admin@yagyeong.example', name: '운영팀', role: 'ADMIN', status: 'ACTIVE', organization: null },
  { email: 'manager@yagyeong.example', name: '김상인', role: 'VENUE_MANAGER', status: 'ACTIVE', organization: '사당 상인회(예시)' },
  { email: 'manager2@yagyeong.example', name: '이거점', role: 'VENUE_MANAGER', status: 'ACTIVE', organization: '달빛야장 운영 협의체(예시)' },
  { email: 'pending@yagyeong.example', name: '박대기', role: 'VENUE_MANAGER', status: 'PENDING', organization: '승인 대기 상인회(예시)' },
  { email: 'provider@yagyeong.example', name: '최공간', role: 'SPACE_PROVIDER', status: 'ACTIVE', organization: '낮에만 여는 꽃집(예시)' },
  { email: 'operator@yagyeong.example', name: '정버스킹', role: 'OPERATOR', status: 'ACTIVE', organization: null },
  { email: 'operator2@yagyeong.example', name: '한공방', role: 'OPERATOR', status: 'ACTIVE', organization: null },
  { email: 'operator3@yagyeong.example', name: '윤타로', role: 'OPERATOR', status: 'ACTIVE', organization: null },
  { email: 'operator4@yagyeong.example', name: '서사진', role: 'OPERATOR', status: 'ACTIVE', organization: null },
  { email: 'operator5@yagyeong.example', name: '문셀러', role: 'OPERATOR', status: 'ACTIVE', organization: null },
  { email: 'operator6@yagyeong.example', name: '강재즈', role: 'OPERATOR', status: 'ACTIVE', organization: null },
] as const;

interface Content {
  operator: string;
  displayName: string;
  bio: string;
  region: string;
  type: ContentType;
  title: string;
  intro: string;
  plan: string;
}

const CONTENTS: Content[] = [
  {
    operator: 'operator@yagyeong.example', displayName: '달빛 버스킹', region: '동작구', type: 'PERFORMANCE',
    bio: '통기타와 젬베로 골목을 채우는 2인조 버스킹 팀이에요. 조용한 주택가 옆에서도 가능한 소규모 앰프만 써요.',
    title: '어쿠스틱 듀오 라이브',
    intro: '퇴근길에 잠깐 멈춰 듣기 좋은 어쿠스틱 커버곡과 자작곡 무대예요.',
    plan: '40분 공연 2회, 사이에 20분 쉬어요. 소형 앰프 1대만 쓰고 21시 이후에는 음량을 낮춰요.',
  },
  {
    operator: 'operator2@yagyeong.example', displayName: '밤손 공방', region: '광진구', type: 'CLASS',
    bio: '향초와 디퓨저를 만드는 원데이 클래스를 열어요. 한 번에 8명까지 받아요.',
    title: '향초 만들기 원데이 클래스',
    intro: '30분이면 완성하는 소이 캔들 클래스예요. 만든 향초는 바로 가져갈 수 있어요.',
    plan: '테이블 2개, 회차당 8명씩 3회 진행해요. 전기는 왁스 워머 1대만 필요해요.',
  },
  {
    operator: 'operator3@yagyeong.example', displayName: '심야 타로 테이블', region: '강남구', type: 'EXPERIENCE',
    bio: '가볍게 즐기는 타로 상담 부스를 운영해요. 1인 10분 내외로 진행해요.',
    title: '한밤의 타로 상담',
    intro: '오늘 하루를 정리하는 원 카드 타로예요. 줄 서지 않게 번호표로 안내해요.',
    plan: '테이블 1개와 의자 3개를 직접 가져와요. 조명은 충전식 랜턴을 써서 전기가 필요 없어요.',
  },
  {
    operator: 'operator4@yagyeong.example', displayName: '밤마실 가이드', region: '도봉구', type: 'TOUR',
    bio: '동네 골목과 가게를 걸어서 소개하는 야간 산책 모임을 열어요. 한 번에 12명까지 받아요.',
    title: '야간 골목 산책 투어',
    intro: '상점가에서 출발해 골목의 가게 다섯 곳을 들르는 70분 산책이에요. 마지막은 근처 식당가에서 끝나요.',
    plan: '정원 12명, 안내자 2명이 앞뒤로 걸어요. 출발 10분 전에 모이고, 해산은 상점가 입구에서 해요.',
  },
  {
    operator: 'operator5@yagyeong.example', displayName: '주말 손장터', region: '중랑구', type: 'GOODS',
    bio: '직접 만든 액세서리와 엽서를 파는 셀러 모임이에요.',
    title: '수공예 야시장',
    intro: '셀러 5팀이 모여 수공예 액세서리, 엽서, 키링을 판매해요.',
    plan: '접이식 테이블 5개를 일렬로 놓아요. 카드 결제 단말기를 가져오고 쓰레기는 되가져가요.',
  },
  {
    operator: 'operator6@yagyeong.example', displayName: '세컨드 옷장', region: '강남구', type: 'GOODS',
    bio: '빈티지 옷과 소품을 골라 파는 팝업 셀러예요. 행거 2개와 거울만 있으면 열 수 있어요.',
    title: '빈티지 옷·소품 팝업',
    intro: '직접 고른 빈티지 재킷과 니트, 가방을 한 자리에서 입어 보고 살 수 있어요.',
    plan: '행거 2개와 접이식 테이블 1개를 놓아요. 카드·간편결제가 되고, 사업자등록이 돼 있어요.',
  },
];

interface PlaceSeed {
  key: string;
  owner: string;
  name: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  trdarCd: string;
  hotspotCd: string | null;
  description: string;
}

// 위치는 이름이 비슷한 상권(영역-상권 OpenAPI)의 중심 좌표로 근사한 값이다. 실제 행사 위치와 다를 수 있다.
const PLACES: PlaceSeed[] = [
  {
    key: 'sadang-orak', owner: 'manager@yagyeong.example', name: '사당오락 달빛야장', district: '동작구',
    address: '서울 동작구 사당1동 일대 (사당역 10번 출구 상권 중심, 근사 위치)', lat: 37.479418, lng: 126.978157,
    trdarCd: '3110850', hotspotCd: 'POI029',
    description: '사당역 인근 골목에서 열리는 야장 거점이에요. 퇴근길 유동인구가 많아 짧은 공연과 체험 부스가 잘 어울려요.',
  },
  {
    key: 'sadang1-meokja', owner: 'manager@yagyeong.example', name: '사당1동 먹자골목', district: '동작구',
    address: '서울 동작구 사당1동 먹자골목 상점가 (상권 중심, 근사 위치)', lat: 37.478274, lng: 126.980588,
    trdarCd: '3130274', hotspotCd: 'POI029',
    description: '식당이 모여 있는 먹자골목이에요. 식사 손님이 머무는 시간에 맞춰 조용한 공연이나 전시를 찾고 있어요.',
  },
  {
    key: 'kondae', owner: 'manager2@yagyeong.example', name: '건대 맛의거리', district: '광진구',
    address: '서울 광진구 화양동 건대입구역 상권 (상권 중심, 근사 위치)', lat: 37.540524, lng: 127.069418,
    trdarCd: '3120053', hotspotCd: 'POI015',
    description: '대학가의 활기가 늦게까지 이어지는 거리예요. 클래스와 플리마켓처럼 참여형 콘텐츠를 환영해요.',
  },
  {
    key: 'serosu', owner: 'manager2@yagyeong.example', name: '세로수길', district: '강남구',
    address: '서울 강남구 신사동 가로수길 상권 (상권 중심, 근사 위치)', lat: 37.520774, lng: 127.022579,
    trdarCd: '3120186', hotspotCd: 'POI059',
    description: '가로수길 안쪽 골목이에요. 작은 전시와 팝업이 어울리는 보행 친화 거리예요.',
  },
  {
    key: 'changdong', owner: 'manager2@yagyeong.example', name: '창동역 상점가', district: '도봉구',
    address: '서울 도봉구 창4동 창동역 상점가 (상권 중심, 근사 위치)', lat: 37.652914, lng: 127.049295,
    trdarCd: '3130153', hotspotCd: 'POI079',
    description: '창동역 앞 상점가예요. 가족 단위 방문객이 많아 체험 부스와 클래스 수요가 있어요.',
  },
  {
    key: 'sangbong', owner: 'manager2@yagyeong.example', name: '상봉 먹자골목', district: '중랑구',
    address: '서울 중랑구 상봉2동 상봉역 상권 (상권 중심, 근사 위치)', lat: 37.596373, lng: 127.087757,
    trdarCd: '3120069', hotspotCd: null,
    description: '상봉역 주변 먹자골목이에요. 주말 저녁에 볼거리를 더할 셀러를 찾고 있어요.',
  },
];

/** 예시 거점의 비상 연락처. 실제 번호가 아니다 */
const SAMPLE_EMERGENCY_CONTACT = '(예시) 상인회 사무실 02-000-0000';

/** 예시 슬롯의 우천 계획: 예시 키에서 고르게 정한다 */
function sampleRainPlan(key: string): 'PROCEED' | 'POSTPONE' | 'CANCEL' {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (['PROCEED', 'POSTPONE', 'CANCEL'] as const)[h % 3];
}

const RULES = {
  ruleNoise: '앰프는 소형 1대까지, 21시 이후에는 음량을 낮춰 주세요. 주거지 방향으로 스피커를 두지 않아요.',
  ruleClosing: '22시 30분까지 운영을 마치고 23시까지 철수를 끝내 주세요.',
  ruleCleanliness: '쓰레기는 모두 되가져가고, 바닥 테이프와 설치물은 흔적 없이 치워 주세요.',
  ruleEtc: '통행로 폭 2m를 항상 비워 두고, 화기 사용은 금지예요.',
  emergencyContact: SAMPLE_EMERGENCY_CONTACT,
};

const TIME_BANDS: [string, string][] = [
  ['18:00', '21:00'],
  ['19:00', '22:00'],
  ['18:30', '21:30'],
  ['20:00', '22:30'],
];

const SPOT_NAMES = ['중앙 광장 자리', '골목 입구 자리', '가로등 아래 자리', '분수대 옆 자리'];

/** KST 날짜의 일련번호(1970-01-01 기준). 일정 패턴을 날짜로만 결정해 재실행해도 같은 결과가 나온다. */
function dayNumber(dateStr: string): number {
  return Math.floor(fromKst(dateStr, '12:00')!.getTime() / 86400000);
}

/** 그 날짜에 그 거점에서 예시 콘텐츠가 열리는지 (3일 중 2일) */
export function demoRunsOn(placeIndex: number, dateStr: string): boolean {
  return (dayNumber(dateStr) + placeIndex * 2) % 3 !== 0;
}

async function userIdByEmail(): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({ where: { email: { in: DEMO_ACCOUNTS.map((a) => a.email) } }, select: { id: true, email: true } });
  return new Map(users.map((u) => [u.email, u.id]));
}

/** 계정·프로필·거점을 만든다(이미 있으면 건너뜀). */
export async function seedBase(log: (m: string) => void = () => {}) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  for (const a of DEMO_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: a.email },
      create: { email: a.email, name: a.name, role: a.role, status: a.status, organization: a.organization, passwordHash, isSample: true },
      update: {},
    });
  }
  const ids = await userIdByEmail();

  for (const c of CONTENTS) {
    const userId = ids.get(c.operator)!;
    const types = [...new Set(CONTENTS.filter((x) => x.operator === c.operator).map((x) => x.type))];
    await prisma.operatorProfile.upsert({
      where: { userId },
      create: { userId, displayName: c.displayName, bio: c.bio, contentTypes: types, region: c.region, portfolioUrl: null, isSample: true },
      update: {},
    });
  }

  for (const p of PLACES) {
    const ownerId = ids.get(p.owner)!;
    const exists = await prisma.place.findFirst({ where: { ownerId, name: p.name, isSample: true } });
    if (exists) continue;
    // 공공데이터가 이미 적재돼 있으면 좌표로 다시 연결하고, 없으면 미리 확인한 코드를 쓴다.
    const linked = await linkPublicData(p.lat, p.lng);
    await prisma.place.create({
      data: {
        kind: 'HUB',
        ownerId,
        name: p.name,
        description: `${p.description} (예시 소개: 실제 운영 정보와 다를 수 있어요.)`,
        address: p.address,
        district: p.district,
        lat: p.lat,
        lng: p.lng,
        ...RULES,
        trdarCd: linked.trdarCd ?? p.trdarCd,
        hotspotCd: linked.hotspotCd ?? p.hotspotCd,
        isSample: true,
      },
    });
  }

  // 2단계 구조 확인용 민간 공간 1곳 (플래그가 꺼져 있으면 화면에 나오지 않는다)
  const providerId = ids.get('provider@yagyeong.example')!;
  if (!(await prisma.place.findFirst({ where: { ownerId: providerId, isSample: true } }))) {
    await prisma.place.create({
      data: {
        kind: 'PRIVATE_SPACE',
        ownerId: providerId,
        name: '낮에만 여는 꽃집 (예시)',
        description: '19시에 문을 닫는 꽃집이에요. 밤에는 12㎡ 매장을 소규모 클래스 공간으로 내어 드려요. (2단계 예시)',
        address: '서울 광진구 화양동 (예시 위치)',
        district: '광진구',
        lat: 37.5418,
        lng: 127.0705,
        ...RULES,
        trdarCd: '3120053',
        hotspotCd: 'POI015',
        daytimeBusiness: '꽃집 · 10:00~19:00 영업',
        landlordConsent: true,
        landlordConsentAt: new Date(),
        depositAmount: 100000,
        damageTermsVersion: DAMAGE_TERMS_VERSION,
        isSample: true,
      },
    });
  }
  log(`예시 계정 ${DEMO_ACCOUNTS.length}개, 거점 ${PLACES.length}곳 준비 완료`);
}

async function samplePlaces() {
  const ids = await userIdByEmail();
  const rows = await prisma.place.findMany({ where: { isSample: true, kind: 'HUB' } });
  return PLACES.map((p, index) => ({ seed: p, index, row: rows.find((r) => r.name === p.name && r.ownerId === ids.get(p.owner)) })).filter(
    (x): x is { seed: PlaceSeed; index: number; row: (typeof rows)[number] } => !!x.row,
  );
}

async function createSampleSlot(opts: {
  sampleKey: string;
  place: Awaited<ReturnType<typeof samplePlaces>>[number]['row'];
  title: string;
  date: string;
  band: [string, string];
  allowedTypes: ContentType[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: FeeType;
  amount: number;
  applyDeadline: Date;
  status: SlotStatus;
  note?: string;
  applications: { content: Content; status: 'SUBMITTED' | 'ACCEPTED' | 'REJECTED'; appliedAt: Date }[];
  reviews?: { toPlace?: [number, string]; toOperator?: [number, string] };
  ids: Map<string, string>;
}) {
  if (await prisma.slot.findUnique({ where: { sampleKey: opts.sampleKey } })) return false;
  const startAt = fromKst(opts.date, opts.band[0])!;
  const endAt = fromKst(opts.date, opts.band[1])!;
  const rules = rulesText(opts.place);

  await prisma.$transaction(async (tx) => {
    const slot = await tx.slot.create({
      data: {
        placeId: opts.place.id,
        title: opts.title,
        startAt,
        endAt,
        allowedTypes: opts.allowedTypes,
        areaSqm: opts.areaSqm,
        hasPower: opts.hasPower,
        hasWater: opts.hasWater,
        feeType: opts.feeType,
        amount: opts.amount,
        applyDeadline: opts.applyDeadline,
        status: opts.status,
        note: opts.note ?? null,
        rainPlan: sampleRainPlan(opts.sampleKey),
        isSample: true,
        sampleKey: opts.sampleKey,
      },
    });
    let acceptedOperatorId: string | null = null;
    for (const a of opts.applications) {
      const operatorId = opts.ids.get(a.content.operator)!;
      const decided = a.status !== 'SUBMITTED';
      const app = await tx.application.create({
        data: {
          slotId: slot.id,
          operatorId,
          contentType: a.content.type,
          title: a.content.title,
          intro: a.content.intro,
          plan: a.content.plan,
          status: a.status,
          decidedAt: decided ? opts.applyDeadline : null,
          isSample: true,
          createdAt: a.appliedAt,
        },
      });
      const agreements: Prisma.AgreementCreateManyInput[] = [
        { kind: 'PLACE_RULES', stage: 'APPLY', userId: operatorId, placeId: opts.place.id, slotId: slot.id, applicationId: app.id, textSnapshot: rules, agreedAt: a.appliedAt },
      ];
      if (a.status === 'ACCEPTED') {
        acceptedOperatorId = operatorId;
        agreements.push(
          { kind: 'PLACE_RULES', stage: 'CONFIRM', userId: operatorId, placeId: opts.place.id, slotId: slot.id, applicationId: app.id, textSnapshot: rules, agreedAt: opts.applyDeadline },
          { kind: 'PLACE_RULES', stage: 'CONFIRM', userId: opts.place.ownerId, placeId: opts.place.id, slotId: slot.id, applicationId: app.id, textSnapshot: rules, agreedAt: opts.applyDeadline },
        );
      }
      await tx.agreement.createMany({ data: agreements });
    }
    if (acceptedOperatorId) {
      const settled = opts.status === 'SETTLED';
      await tx.settlement.create({
        data: {
          slotId: slot.id,
          feeType: opts.feeType,
          amount: opts.amount,
          status: opts.feeType === 'FREE' ? 'NOT_REQUIRED' : settled ? 'PAID' : 'PENDING',
          settledAt: settled ? new Date(endAt.getTime() + 2 * 86400000) : null,
          memo: settled ? '예시 정산 기록' : null,
        },
      });
      if (opts.reviews?.toPlace) {
        await tx.review.create({
          data: { slotId: slot.id, direction: 'OPERATOR_TO_PLACE', authorId: acceptedOperatorId, targetId: opts.place.ownerId, rating: opts.reviews.toPlace[0], comment: opts.reviews.toPlace[1], isSample: true, createdAt: new Date(endAt.getTime() + 86400000) },
        });
      }
      if (opts.reviews?.toOperator) {
        await tx.review.create({
          data: { slotId: slot.id, direction: 'PLACE_TO_OPERATOR', authorId: opts.place.ownerId, targetId: acceptedOperatorId, rating: opts.reviews.toOperator[0], comment: opts.reviews.toOperator[1], isSample: true, createdAt: new Date(endAt.getTime() + 86400000) },
        });
      }
    }
  });
  return true;
}

const REVIEWS_TO_PLACE: [number, string][] = [
  [5, '전기 연결이 편했고 상인분들이 친절하게 안내해 주셨어요.'],
  [4, '유동인구가 많아 반응이 좋았어요. 철수 시간이 조금 빠듯했어요.'],
  [5, '자리가 넓고 조명이 좋아서 준비한 것보다 잘 보였어요.'],
  [4, '안내가 명확해서 처음 와도 헤매지 않았어요.'],
];
const REVIEWS_TO_OPERATOR: [number, string][] = [
  [5, '시간 약속을 잘 지키고 정리까지 깔끔하게 해 주셨어요.'],
  [5, '손님들이 오래 머물러서 골목 분위기가 좋아졌어요.'],
  [4, '음량 조절 요청에 바로 대응해 주셨어요.'],
  [5, '다음에도 꼭 다시 모시고 싶어요.'],
];

/**
 * 예시 일정을 과거 14일~앞으로 6일 범위로 채운다. sampleKey로 중복을 막으므로 여러 번 실행해도 안전하다.
 * 수집기가 매시간 호출해 시연 기간 동안 "오늘 밤"이 비지 않게 한다.
 */
export async function ensureDemoSchedule(now = new Date(), log: (m: string) => void = () => {}): Promise<number> {
  const ids = await userIdByEmail();
  if (ids.size === 0) return 0;
  const places = await samplePlaces();
  const today = kstDateStr(now);
  let created = 0;

  for (const { seed, index, row } of places) {
    // ① 확정·완료된 콘텐츠 일정
    for (let d = -14; d <= 6; d++) {
      const date = addDaysKst(today, d);
      if (!demoRunsOn(index, date)) continue;
      const n = dayNumber(date);
      const content = CONTENTS[(n + index) % CONTENTS.length];
      const band = TIME_BANDS[(n + index) % TIME_BANDS.length];
      const endAt = fromKst(date, band[1])!;
      const ended = endAt.getTime() <= now.getTime();
      const status: SlotStatus = !ended ? 'CONFIRMED' : d <= -7 ? 'SETTLED' : 'COMPLETED';
      const deadline = fromKst(addDaysKst(date, -3), '23:59')!;
      const rival = CONTENTS[(n + index + 2) % CONTENTS.length];
      const ok = await createSampleSlot({
        sampleKey: `run:${seed.key}:${date}`,
        place: row,
        title: SPOT_NAMES[(n + index) % SPOT_NAMES.length],
        date,
        band,
        allowedTypes: [...new Set<ContentType>([content.type, 'GOODS', 'EXPERIENCE'])],
        areaSqm: 12 + ((n + index) % 4) * 6,
        hasPower: true,
        hasWater: (n + index) % 2 === 0,
        feeType: index % 3 === 0 ? 'SUBSIDY' : index % 3 === 1 ? 'FREE' : 'FEE',
        amount: index % 3 === 0 ? 50000 : index % 3 === 1 ? 0 : 20000,
        applyDeadline: deadline,
        status,
        applications: [
          { content, status: 'ACCEPTED', appliedAt: new Date(deadline.getTime() - 2 * 86400000) },
          ...(rival.operator !== content.operator ? [{ content: rival, status: 'REJECTED' as const, appliedAt: new Date(deadline.getTime() - 86400000) }] : []),
        ],
        reviews: ended
          ? {
              toPlace: status === 'SETTLED' || n % 2 === 0 ? REVIEWS_TO_PLACE[(n + index) % REVIEWS_TO_PLACE.length] : undefined,
              toOperator: status === 'SETTLED' ? REVIEWS_TO_OPERATOR[(n + index) % REVIEWS_TO_OPERATOR.length] : undefined,
            }
          : undefined,
        ids,
      });
      if (ok) created += 1;
    }

    // ② 모집 중인 슬롯 (3~12일 뒤)
    for (let d = 3; d <= 12; d++) {
      const date = addDaysKst(today, d);
      const n = dayNumber(date);
      if ((n + index) % 4 !== 0) continue;
      const deadline = fromKst(addDaysKst(date, -2), '23:59')!;
      if (deadline.getTime() <= now.getTime()) continue;
      const types: ContentType[][] = [
        ['PERFORMANCE', 'EXPERIENCE'],
        ['CLASS', 'GOODS', 'EXPERIENCE'],
        ['EXHIBITION', 'GOODS'],
        ['PERFORMANCE', 'CLASS', 'EXHIBITION', 'GOODS', 'EXPERIENCE'],
      ];
      const allowed = types[(n + index) % types.length];
      const applicants = n % 2 === 0 ? CONTENTS.filter((c) => allowed.includes(c.type)).slice(0, 2) : [];
      const ok = await createSampleSlot({
        sampleKey: `recruit:${seed.key}:${date}`,
        place: row,
        title: ['주말 야장 메인 자리', '상점가 쉼터 앞 자리', '골목 안쪽 조용한 자리'][(n + index) % 3],
        date,
        band: TIME_BANDS[(n + index + 1) % TIME_BANDS.length],
        allowedTypes: allowed,
        areaSqm: 10 + ((n + index) % 5) * 5,
        hasPower: (n + index) % 3 !== 0,
        hasWater: (n + index) % 4 === 0,
        feeType: (n + index) % 3 === 0 ? 'SUBSIDY' : (n + index) % 3 === 1 ? 'FREE' : 'FEE',
        amount: (n + index) % 3 === 0 ? 70000 : (n + index) % 3 === 1 ? 0 : 15000,
        applyDeadline: deadline,
        status: 'RECRUITING',
        note: '설치는 시작 30분 전부터 가능해요.',
        applications: applicants.map((content, i) => ({ content, status: 'SUBMITTED' as const, appliedAt: new Date(now.getTime() - (i + 1) * 3600000) })),
        ids,
      });
      if (ok) created += 1;
    }
  }
  if (created) log(`예시 일정 ${created}건 추가`);
  return created;
}

/** 지원자 비교 화면을 바로 볼 수 있게, 심사중 슬롯을 호스트별로 1건씩 만든다(최초 시드 때만). */
export async function seedReviewingSlots(now = new Date()) {
  const ids = await userIdByEmail();
  const places = await samplePlaces();
  const today = kstDateStr(now);
  for (const key of ['sadang-orak', 'kondae']) {
    const p = places.find((x) => x.seed.key === key);
    if (!p) continue;
    const date = addDaysKst(today, 2);
    await createSampleSlot({
      sampleKey: `review:${key}:first`,
      place: p.row,
      title: '금요일 중앙 무대 앞 자리',
      date,
      band: ['19:00', '22:00'],
      allowedTypes: ['PERFORMANCE', 'CLASS', 'EXPERIENCE', 'GOODS'],
      areaSqm: 20,
      hasPower: true,
      hasWater: false,
      feeType: 'SUBSIDY',
      amount: 80000,
      applyDeadline: new Date(now.getTime() - 3600000),
      status: 'REVIEWING',
      note: '지원자 3팀 중 1팀을 확정해 주세요. (예시)',
      applications: [CONTENTS[0], CONTENTS[1], CONTENTS[2]].map((content, i) => ({
        content,
        status: 'SUBMITTED' as const,
        appliedAt: new Date(now.getTime() - (i + 2) * 86400000),
      })),
      ids,
    });
  }
}

/** 신고 처리 화면 확인용 예시 신고 1건 */
export async function seedAbuseReport() {
  if ((await prisma.abuseReport.count()) > 0) return;
  const place = await prisma.place.findFirst({ where: { isSample: true, kind: 'HUB' } });
  if (!place) return;
  await prisma.abuseReport.create({
    data: { targetType: 'PLACE', targetId: place.id, reason: '허위·과장 정보', detail: '(예시 신고) 소개에 적힌 전기 사용 가능 여부가 실제와 달라요.' },
  });
}

// ── 시연용 합성 시계열 (DEMO) ──

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 효과 리포트 화면의 모양을 미리 볼 수 있게 과거 21일치 야간 스냅샷을 합성한다.
 * source = DEMO 로 저장되며, 리포트에서 "예시 시계열" 보기를 켰을 때만 쓰이고 항상 "실제 수집값 아님"으로 표시된다.
 * 실시간 화면과 입지 점수에는 절대 쓰이지 않는다.
 *
 * 운영일과 비운영일을 구분하지 않고 요일·시간대 모양과 무작위 변동만 넣는다.
 * 콘텐츠 효과가 있는 것처럼 보이는 값을 지어내지 않기 위해서다.
 */
export async function seedDemoTimeseries(now = new Date(), log: (m: string) => void = () => {}) {
  const places = await samplePlaces();
  const today = kstDateStr(now);
  const hotspots = new Set(places.map((p) => p.row.hotspotCd).filter((v): v is string => !!v));
  let total = 0;
  for (const areaCd of hotspots) {
    const rand = mulberry32([...areaCd].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const basePop = 9000 + Math.floor(rand() * 9000);
    const basePay = 20 + Math.floor(rand() * 40);
    const rows: Prisma.HotspotSnapshotCreateManyInput[] = [];
    for (let d = -21; d <= -1; d++) {
      const date = addDaysKst(today, d);
      const dow = kstParts(fromKst(date, '12:00')!).dow;
      const weekend = dow === 5 || dow === 6 ? 1.18 : 1;
      for (let hour = 17; hour <= 23; hour++) {
        const shape = [0.85, 1.0, 1.08, 1.02, 0.9, 0.72, 0.55][hour - 17];
        const pop = basePop * shape * weekend * (0.9 + rand() * 0.2);
        const pay = basePay * shape * weekend * (0.85 + rand() * 0.3);
        const popMin = Math.round(pop / 500) * 500;
        rows.push({
          areaCd,
          source: 'DEMO',
          observedAt: fromKst(date, `${String(hour).padStart(2, '0')}:00`)!,
          collectedAt: now,
          congestLevel: pop > 16000 ? '약간 붐빔' : pop > 10000 ? '보통' : '여유',
          popMin,
          popMax: popMin + 500,
          cmrclLevel: pay > 50 ? '분주한' : pay > 25 ? '보통' : '한산한',
          payCnt: Math.round(pay),
          payAmtMin: Math.round(pay * 21000),
          payAmtMax: Math.round(pay * 24000),
        });
      }
    }
    const r = await prisma.hotspotSnapshot.createMany({ data: rows, skipDuplicates: true });
    total += r.count;
  }
  if (total) log(`시연용 합성 시계열 ${total}건 추가 (source=DEMO)`);
  return total;
}

// ── 예시 성과 (현장 기록과 방문 확인) ──

function pick<T>(rnd: () => number, table: [T, number][]): T {
  let r = rnd();
  for (const [value, p] of table) {
    if (r < p) return value;
    r -= p;
  }
  return table[table.length - 1][0];
}

/**
 * 운영이 끝난 예시 슬롯에 현장 기록과 방문 확인을 채운다. 이미 현장 기록이 있는 슬롯은 건너뛴다.
 * 분포는 모든 유형·거점에 똑같다. 어떤 유형이나 거점이 더 낫다는 인상을 지어내지 않기 위해서다.
 * 설계: docs/designs/night-outcome-loop.md
 */
export async function ensureDemoOutcomes(log: (m: string) => void = () => {}): Promise<number> {
  const slots = await prisma.slot.findMany({
    where: { isSample: true, status: { in: ['COMPLETED', 'SETTLED'] }, outcome: null, applications: { some: { status: 'ACCEPTED' } } },
    select: { id: true, sampleKey: true },
  });
  for (const slot of slots) {
    let seed = 0;
    for (const ch of slot.sampleKey ?? slot.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = mulberry32(seed);
    const headcount = 40 + Math.floor(rnd() * 81);
    const checkinCount = Math.round(headcount * (0.15 + rnd() * 0.2));
    const checkins = Array.from({ length: checkinCount }, (_, i) => ({
      slotId: slot.id,
      deviceHash: `seed:${i}`,
      reason: rnd() < 0.8 ? (rnd() < 0.5 ? ('FOR_CONTENT' as const) : ('ALREADY_HERE' as const)) : null,
      nextAction:
        rnd() < 0.75
          ? pick(rnd, [
              ['DINING' as const, 0.35],
              ['CAFE' as const, 0.2],
              ['SHOPPING' as const, 0.1],
              ['OTHER_CONTENT' as const, 0.1],
              ['HOME' as const, 0.25],
            ])
          : null,
    }));
    const merchantReaction = pick(rnd, [
      ['HELPED' as const, 0.45],
      ['NEUTRAL' as const, 0.45],
      ['HURT' as const, 0.1],
    ]);
    const complaintCount = rnd() < 0.85 ? 0 : 1;
    await prisma.$transaction([
      prisma.checkin.createMany({ data: checkins, skipDuplicates: true }),
      prisma.slotOutcome.create({ data: { slotId: slot.id, headcount, merchantReaction, complaintCount } }),
    ]);
  }
  if (slots.length) log(`예시 성과 ${slots.length}건을 채웠습니다.`);
  return slots.length;
}

// ── 예시 사업 모델 데이터 (수익 배분, 추천 연령대, 조리 설비) ──

const SAMPLE_AGES: Record<string, ('A10' | 'A20' | 'A30' | 'A40' | 'A50')[]> = {
  PERFORMANCE: ['A20', 'A30'],
  CLASS: ['A30', 'A40', 'A50'],
  EXHIBITION: [], // 전 연령
  GOODS: ['A20', 'A30', 'A40'],
  EXPERIENCE: ['A10', 'A20'],
  FOOD: [],
  TOUR: ['A20', 'A30', 'A40'],
};

/**
 * 이미 만들어진 예시 데이터에 사업 모델 관련 값을 채운다. 여러 번 실행해도 결과가 같다.
 *  - 이용료(FEE) 예시 슬롯을 수익 배분(거점 7%)으로 바꾼다.
 *  - 운영이 끝난 수익 배분 예시 슬롯에 예시 매출과 배분액을 넣는다.
 *  - 예시 지원서에 콘텐츠 유형별 추천 연령대를 넣는다.
 *  - 예시 거점 한 곳(건대 맛의거리)을 "조리 설비 있음"으로 표시한다.
 * 모두 예시 슬롯·예시 거점에만 적용되고 화면에 "예시 데이터"로 표시된다.
 */
/**
 * 예시 데이터에 운영 안전장치 값을 채운다(이 기능이 생기기 전에 만든 예시에도):
 * 예시 거점의 비상 연락처, 예시 슬롯의 우천 계획, 끝난 예시 운영의 출석 기록(참석 확인과 도착 확인).
 */
export async function ensureDemoSafety(log: (m: string) => void = () => {}): Promise<void> {
  const places = await prisma.place.updateMany({ where: { isSample: true, emergencyContact: null }, data: { emergencyContact: SAMPLE_EMERGENCY_CONTACT } });
  const slots = await prisma.slot.findMany({ where: { isSample: true, rainPlan: null }, select: { id: true, sampleKey: true } });
  for (const plan of ['PROCEED', 'POSTPONE', 'CANCEL'] as const) {
    const ids = slots.filter((x) => sampleRainPlan(x.sampleKey ?? x.id) === plan).map((x) => x.id);
    if (ids.length) await prisma.slot.updateMany({ where: { id: { in: ids } }, data: { rainPlan: plan } });
  }
  // 끝난 예시 운영: 시작 20시간 전에 참석을 확인하고 40분 전에 도착한 것으로 둔다
  const ran = await prisma.application.findMany({
    where: { isSample: true, status: 'ACCEPTED', arrivedAt: null, noShowAt: null, slot: { status: { in: ['COMPLETED', 'SETTLED'] } } },
    select: { id: true, slot: { select: { startAt: true } } },
  });
  for (const a of ran) {
    await prisma.application.update({ where: { id: a.id }, data: { reconfirmedAt: new Date(a.slot.startAt.getTime() - 20 * 3_600_000), arrivedAt: new Date(a.slot.startAt.getTime() - 40 * 60_000) } });
  }
  if (places.count || slots.length || ran.length) log(`예시 안전장치 보충: 비상 연락처 ${places.count}곳, 우천 계획 ${slots.length}건, 출석 기록 ${ran.length}건`);
}

/** 예시 거점의 참여 상점. 실제 가게가 아니다. 사용 확인 번호는 0000이다 */
const SAMPLE_SHOPS = [
  { name: '(예시) 골목 분식', category: 'FOOD', benefit: '떡볶이 주문 시 튀김 2개', address: '상점가 입구에서 20m' },
  { name: '(예시) 달빛 카페', category: 'CAFE', benefit: '음료 1,000원 할인', address: '상점가 가운데 사거리' },
  { name: '(예시) 한 잔 포차', category: 'BAR', benefit: '기본 안주 1접시', address: '상점가 끝 골목' },
] as const;

/** 예시 거점에 참여 상점이 없으면 예시 상점 세 곳을 넣는다 */
export async function ensureDemoShops(log: (m: string) => void = () => {}): Promise<void> {
  const places = await prisma.place.findMany({ where: { isSample: true, kind: 'HUB', shops: { none: {} } }, select: { id: true } });
  for (const p of places) {
    await prisma.partnerShop.createMany({ data: SAMPLE_SHOPS.map((s) => ({ placeId: p.id, name: s.name, category: s.category, benefit: s.benefit, address: s.address, pin: '0000', isSample: true })) });
  }
  if (places.length) log(`예시 참여 상점 보충: 거점 ${places.length}곳`);
}

export async function ensureDemoBusiness(log: (m: string) => void = () => {}): Promise<void> {
  const { PLATFORM_FEE_PCT, DEFAULT_PLACE_SHARE_PCT, splitRevenue } = await import('../domain/fees');

  const converted = await prisma.slot.updateMany({ where: { isSample: true, feeType: 'FEE' }, data: { feeType: 'REVENUE_SHARE', amount: 0, sharePct: DEFAULT_PLACE_SHARE_PCT } });

  const ran = await prisma.slot.findMany({
    where: { isSample: true, feeType: 'REVENUE_SHARE', status: { in: ['COMPLETED', 'SETTLED'] }, applications: { some: { status: 'ACCEPTED' } }, OR: [{ settlement: null }, { settlement: { salesAmount: null } }] },
    select: { id: true, sampleKey: true, status: true, sharePct: true, endAt: true },
  });
  for (const slot of ran) {
    let seed = 7;
    for (const ch of slot.sampleKey ?? slot.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    // 예시 매출: 6만~36만 원(천 원 단위). 유형이나 거점에 따라 다르게 만들지 않는다.
    const sales = 60000 + Math.floor(mulberry32(seed)() * 301) * 1000;
    const split = splitRevenue(sales, slot.sharePct ?? DEFAULT_PLACE_SHARE_PCT, PLATFORM_FEE_PCT);
    const data = {
      feeType: 'REVENUE_SHARE' as const,
      amount: split.placeShare + split.platformFee,
      salesAmount: split.sales,
      salesReportedAt: slot.endAt,
      placeSharePct: slot.sharePct ?? DEFAULT_PLACE_SHARE_PCT,
      platformFeePct: PLATFORM_FEE_PCT,
      placeShareAmount: split.placeShare,
      platformFeeAmount: split.platformFee,
      status: slot.status === 'SETTLED' ? ('PAID' as const) : ('PENDING' as const),
      settledAt: slot.status === 'SETTLED' ? slot.endAt : null,
    };
    await prisma.settlement.upsert({ where: { slotId: slot.id }, create: { slotId: slot.id, ...data }, update: data });
  }
  // 수익 배분으로 바꾼 슬롯의 남은 정산 기록(아직 운영 전)도 유형을 맞춘다
  await prisma.settlement.updateMany({ where: { feeType: 'FEE', slot: { isSample: true, feeType: 'REVENUE_SHARE' } }, data: { feeType: 'REVENUE_SHARE', amount: 0 } });

  for (const [contentType, ages] of Object.entries(SAMPLE_AGES)) {
    if (ages.length === 0) continue;
    await prisma.application.updateMany({ where: { isSample: true, contentType: contentType as ContentType, targetAges: { isEmpty: true } }, data: { targetAges: ages } });
  }

  await prisma.place.updateMany({ where: { isSample: true, name: '건대 맛의거리', kitchenReady: false }, data: { kitchenReady: true, kitchenNote: '(예시) 상인회 공유주방: 가스 2구, 개수대, 냉장고' } });

  if (converted.count || ran.length) log(`예시 사업 모델 데이터: 수익 배분 전환 ${converted.count}건, 예시 매출 ${ran.length}건.`);

  // ── 현실에 맞춘 구성: 공연 위주였던 예시를 마켓·투어 중심으로, 자리의 종류와 운영 근거를 채운다 ──
  const swaps: { from: string; email: string }[] = [
    { from: '골목 재즈 트리오', email: 'operator6@yagyeong.example' },
    { from: '동네 야경 사진전', email: 'operator4@yagyeong.example' },
  ];
  for (const sw of swaps) {
    const c = CONTENTS.find((x) => x.operator === sw.email);
    if (!c) continue;
    await prisma.application.updateMany({
      where: { isSample: true, title: sw.from },
      data: { title: c.title, intro: c.intro, plan: c.plan, contentType: c.type, targetAges: SAMPLE_AGES[c.type] ?? [] },
    });
    await prisma.operatorProfile.updateMany({ where: { user: { email: sw.email }, isSample: true }, data: { displayName: c.displayName, bio: c.bio, contentTypes: [c.type] } });
  }
  // 바뀐 유형이 슬롯의 허용 유형에 들어 있도록 맞춘다
  for (const t of ['GOODS', 'TOUR'] as const) {
    await prisma.$executeRaw`UPDATE "Slot" SET "allowedTypes" = array_append("allowedTypes", ${t}::"ContentType") WHERE "isSample" AND NOT (${t}::"ContentType" = ANY("allowedTypes")) AND id IN (SELECT "slotId" FROM "Application" WHERE "contentType" = ${t}::"ContentType")`;
  }
  // 자리의 종류와 운영 근거
  await prisma.place.updateMany({ where: { isSample: true, permitBasis: null, kind: 'HUB' }, data: { permitBasis: '(예시) 상인회 운영 구역, 구청 승인 야장' } });
  await prisma.place.updateMany({ where: { isSample: true, permitBasis: null, kind: 'PRIVATE_SPACE' }, data: { permitBasis: '(예시) 임대인 동의', category: 'CLOSED_SHOP' } });
  await prisma.place.updateMany({ where: { isSample: true, name: '사당오락 달빛야장', category: 'SHOPPING_STREET' }, data: { category: 'NIGHT_MARKET' } });
  // 서류 확인: 예시 거점의 운영 근거, 건대 맛의거리의 음식 가능, 예시 셀러의 사업자등록을 "확인됨"으로 둔다.
  // 서류 파일은 없고 예시로 표시된다. 실제로 올린 서류(예시가 아닌 건)는 건드리지 않는다.
  const samplePlaces = await prisma.place.findMany({ where: { isSample: true }, select: { id: true, name: true, ownerId: true } });
  const sellers = await prisma.user.findMany({ where: { email: { in: ['operator5@yagyeong.example', 'operator6@yagyeong.example'] } }, select: { id: true } });
  const sampleDocs = [
    ...samplePlaces.map((pl) => ({ kind: 'PLACE_PERMIT' as const, subject: pl.id, userId: pl.ownerId, placeId: pl.id as string | null })),
    ...samplePlaces.filter((pl) => pl.name === '건대 맛의거리').map((pl) => ({ kind: 'PLACE_KITCHEN' as const, subject: pl.id, userId: pl.ownerId, placeId: pl.id as string | null })),
    ...sellers.map((u) => ({ kind: 'OPERATOR_BUSINESS' as const, subject: u.id, userId: u.id, placeId: null as string | null })),
  ];
  await prisma.verification.createMany({
    data: sampleDocs.map((d) => ({ subjectKey: `${d.kind}:${d.subject}`, kind: d.kind, userId: d.userId, placeId: d.placeId, status: 'APPROVED' as const, note: '(예시) 서류 없음', isSample: true, reviewedAt: new Date() })),
    skipDuplicates: true,
  });
}
