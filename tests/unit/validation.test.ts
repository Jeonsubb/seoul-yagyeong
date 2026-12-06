import { describe, expect, it } from 'vitest';
import { abuseSchema, applicationSchema, attendanceSchema, checkinSchema, formToObject, noShowSchema, outcomeSchema, parseForm, parseJson, placeSchema, profileSchema, reviewSchema, signupSchema, slotSchema } from '@/lib/validation';

function form(entries: [string, string][]): FormData {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

const slotBase: [string, string][] = [
  ['__has_allowedTypes', '1'],
  ['title', '금요일 중앙 자리'],
  ['date', '2026-12-08'],
  ['startTime', '19:00'],
  ['endTime', '22:00'],
  ['allowedTypes', 'PERFORMANCE'],
  ['allowedTypes', 'EXPERIENCE'],
  ['areaSqm', '15'],
  ['hasPower', 'on'],
  ['feeType', 'SUBSIDY'],
  ['amount', '60000'],
  ['deadlineDate', '2026-12-05'],
  ['deadlineTime', '23:59'],
  ['rainPlan', 'POSTPONE'],
];

describe('폼 → 객체', () => {
  it('체크박스 묶음은 배열로 모으고 하나도 없으면 빈 배열', () => {
    expect(formToObject(form(slotBase)).allowedTypes).toEqual(['PERFORMANCE', 'EXPERIENCE']);
    expect(formToObject(form([['__has_allowedTypes', '1']])).allowedTypes).toEqual([]);
  });
});

describe('슬롯 입력 검증', () => {
  it('체크하지 않은 체크박스와 비운 선택 항목이 있어도 통과한다', () => {
    const r = parseForm(slotSchema, form(slotBase));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data).toMatchObject({ hasPower: true, hasWater: false, note: null, amount: 60000, allowedTypes: ['PERFORMANCE', 'EXPERIENCE'] });
      expect(r.data.depositAmount).toBeUndefined();
    }
  });
  it('허용 유형이 없으면 거부한다', () => {
    const r = parseForm(slotSchema, form(slotBase.filter(([k]) => k !== 'allowedTypes')));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.state.fieldErrors?.allowedTypes).toContain('하나 이상');
  });
  it('우천 계획을 고르지 않으면 거부한다', () => {
    const r = parseForm(slotSchema, form(slotBase.filter(([k]) => k !== 'rainPlan')));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.state.fieldErrors?.rainPlan).toBeTruthy();
    const ok = parseForm(slotSchema, form(slotBase));
    if (ok.ok) expect(ok.data.rainPlan).toBe('POSTPONE');
  });
  it('유료·지원금 슬롯은 금액이 있어야 한다', () => {
    const r = parseForm(slotSchema, form(slotBase.map(([k, v]) => (k === 'amount' ? [k, '0'] : [k, v]) as [string, string])));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.state.fieldErrors?.amount).toBeTruthy();
  });
  it('정해진 유형 밖의 값과 음수 면적은 거부한다', () => {
    expect(parseForm(slotSchema, form([...slotBase, ['allowedTypes', 'HACK']])).ok).toBe(false);
    expect(parseForm(slotSchema, form(slotBase.map(([k, v]) => (k === 'areaSqm' ? [k, '-3'] : [k, v]) as [string, string]))).ok).toBe(false);
  });
});

describe('지원서·리뷰·신고 검증', () => {
  const app: [string, string][] = [
    ['contentType', 'PERFORMANCE'],
    ['title', '어쿠스틱 라이브'],
    ['intro', '퇴근길에 듣기 좋은 어쿠스틱 무대예요.'],
    ['plan', '40분 공연을 두 번 진행하고 앰프 한 대만 써요.'],
  ];
  it('운영 규칙 동의가 없으면 거부한다', () => {
    const r = parseForm(applicationSchema, form(app));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.state.fieldErrors?.agreeRules).toContain('동의');
    expect(parseForm(applicationSchema, form([...app, ['agreeRules', 'on']])).ok).toBe(true);
  });
  it('포트폴리오 링크는 http(s)만 허용한다', () => {
    const ok = parseForm(applicationSchema, form([...app, ['agreeRules', 'on'], ['portfolioUrl', 'https://example.com/me']]));
    expect(ok.ok && ok.data.portfolioUrl).toBe('https://example.com/me');
    expect(parseForm(applicationSchema, form([...app, ['agreeRules', 'on'], ['portfolioUrl', 'javascript:alert(1)']])).ok).toBe(false);
    const empty = parseForm(applicationSchema, form([...app, ['agreeRules', 'on'], ['portfolioUrl', '']]));
    expect(empty.ok && empty.data.portfolioUrl).toBeNull();
  });
  it('별점은 1~5 정수', () => {
    expect(parseForm(reviewSchema, form([['rating', '5'], ['comment', '친절했어요!']])).ok).toBe(true);
    expect(parseForm(reviewSchema, form([['rating', '6'], ['comment', '친절했어요!']])).ok).toBe(false);
    expect(parseForm(reviewSchema, form([['comment', '친절했어요!']])).ok).toBe(false);
  });
  it('신고 사유는 정해진 값만 받는다', () => {
    expect(parseForm(abuseSchema, form([['targetType', 'PLACE'], ['targetId', 'abc123'], ['reason', '허위·과장 정보']])).ok).toBe(true);
    expect(parseForm(abuseSchema, form([['targetType', 'PLACE'], ['targetId', 'abc123'], ['reason', '그냥']])).ok).toBe(false);
  });
});

describe('가입·프로필·거점 검증', () => {
  it('비밀번호 규칙과 역할 제한', () => {
    const base: [string, string][] = [['email', 'New@Example.com '], ['name', '홍길동'], ['role', 'OPERATOR']];
    const ok = parseForm(signupSchema, form([...base, ['password', 'abcd1234']]));
    expect(ok.ok && ok.data.email).toBe('new@example.com');
    expect(parseForm(signupSchema, form([...base, ['password', 'short1']])).ok).toBe(false);
    expect(parseForm(signupSchema, form([...base, ['password', 'onlyletters']])).ok).toBe(false);
    expect(parseForm(signupSchema, form([['email', 'a@b.co'], ['name', '관리'], ['role', 'ADMIN'], ['password', 'abcd1234']])).ok).toBe(false);
  });
  it('호스트는 소속이 필요하다', () => {
    const base: [string, string][] = [['email', 'm@example.com'], ['name', '김상인'], ['role', 'VENUE_MANAGER'], ['password', 'abcd1234']];
    expect(parseForm(signupSchema, form(base)).ok).toBe(false);
    expect(parseForm(signupSchema, form([...base, ['organization', '○○ 상인회']])).ok).toBe(true);
  });
  it('프로필은 유형을 하나 이상 골라야 한다', () => {
    const base: [string, string][] = [['__has_contentTypes', '1'], ['displayName', '달빛 버스킹'], ['bio', '통기타 듀오 버스킹 팀이에요.']];
    expect(parseForm(profileSchema, form(base)).ok).toBe(false);
    const ok = parseForm(profileSchema, form([...base, ['contentTypes', 'PERFORMANCE'], ['region', ''], ['portfolioUrl', '']]));
    expect(ok.ok && ok.data).toMatchObject({ region: null, portfolioUrl: null, contentTypes: ['PERFORMANCE'] });
  });
  it('거점 위치는 서울 안이어야 한다', () => {
    const base: [string, string][] = [
      ['name', '테스트 야장'], ['description', '테스트용 거점 소개입니다. 열 글자 이상.'], ['address', '서울 어딘가'], ['district', '동작구'],
      ['ruleNoise', '조용히'], ['ruleClosing', '22시까지'], ['ruleCleanliness', '깨끗이'], ['category', 'SHOPPING_STREET'], ['permitBasis', '상인회 운영 구역'],
    ];
    const ok = parseForm(placeSchema, form([...base, ['lat', '37.4794'], ['lng', '126.9781']]));
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data).toMatchObject({ ruleEtc: null, landlordConsent: false, lat: 37.4794 });
    const busan = parseForm(placeSchema, form([...base, ['lat', '35.1796'], ['lng', '129.0756']]));
    expect(busan.ok).toBe(false);
    expect(parseForm(placeSchema, form(base)).ok).toBe(false);
  });
});

describe('방문 확인과 현장 기록 입력 검증', () => {
  const token = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

  it('두 문항을 고르지 않아도(폼에 키가 없어도) 방문 확인이 통과한다', () => {
    const r = parseForm(checkinSchema, form([['token', token]]));
    expect(r.ok && r.data).toEqual({ token, reason: null, nextAction: null });
  });

  it('고른 문항은 그대로 들어오고, 없는 값은 거부한다', () => {
    const r = parseForm(checkinSchema, form([['token', token], ['reason', 'FOR_CONTENT'], ['nextAction', 'CAFE']]));
    expect(r.ok && r.data).toEqual({ token, reason: 'FOR_CONTENT', nextAction: 'CAFE' });
    expect(parseForm(checkinSchema, form([['token', token], ['reason', 'HACK']])).ok).toBe(false);
    expect(parseForm(checkinSchema, form([['token', 'short']])).ok).toBe(false);
  });

  it('현장 기록은 세 값을 모두 비울 수 있고, 비운 값은 0이 아니라 null이다', () => {
    const empty = parseForm(outcomeSchema, form([['headcount', ''], ['complaintCount', '']]));
    expect(empty.ok && empty.data).toEqual({ headcount: null, merchantReaction: null, complaintCount: null });
    const filled = parseForm(outcomeSchema, form([['headcount', '80'], ['merchantReaction', 'HELPED'], ['complaintCount', '0']]));
    expect(filled.ok && filled.data).toEqual({ headcount: 80, merchantReaction: 'HELPED', complaintCount: 0 });
  });

  it('음수와 소수, 범위를 넘는 수는 거부한다', () => {
    expect(parseForm(outcomeSchema, form([['headcount', '-3']])).ok).toBe(false);
    expect(parseForm(outcomeSchema, form([['headcount', '1.5']])).ok).toBe(false);
    expect(parseForm(outcomeSchema, form([['complaintCount', '1000']])).ok).toBe(false);
  });
});

describe('출석 입력 검증(JSON)', () => {
  it('도착 확인은 안전 점검 표시를 불리언으로 받는다', () => {
    const r = parseJson(attendanceSchema, { action: 'ARRIVE', safetyChecked: true });
    expect(r.ok && r.data).toEqual({ action: 'ARRIVE', safetyChecked: true });
    const none = parseJson(attendanceSchema, { action: 'ARRIVE' });
    expect(none.ok && none.data.safetyChecked).toBe(false);
    expect(parseJson(attendanceSchema, { action: 'NOPE' }).ok).toBe(false);
  });
  it('노쇼 여부는 빠뜨릴 수 없다', () => {
    const yes = parseJson(noShowSchema, { noShow: true });
    expect(yes.ok && yes.data.noShow).toBe(true);
    const no = parseJson(noShowSchema, { noShow: false });
    expect(no.ok && no.data.noShow).toBe(false);
    expect(parseJson(noShowSchema, {}).ok).toBe(false);
  });
});
