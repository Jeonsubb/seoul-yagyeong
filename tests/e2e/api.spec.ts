import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';

// JSON API(/api/v1): 네이티브 앱이 쓰는 경로. 계약은 docs/api.md에 있다.
// 로그인 토큰(Bearer), 시민용 조회, 권한, 입력 검증, 그리고 API만으로 도는 핵심 흐름
// (슬롯 등록 → 지원 → 모집 마감·수락 → 시민 목록 노출 → 방문 확인)을 확인한다.
//
// 로그인은 IP+이메일 기준으로 5분에 10번까지다. 다른 테스트가 화면으로 자주 로그인하는
// manager@·operator@ 대신 manager2@와 operator5@를 쓰고, 틀린 비밀번호는 operator6@로 시도한다.
const PASSWORD = 'yagyeong1234';
const MANAGER = 'manager2@yagyeong.example';
const OPERATOR = 'operator5@yagyeong.example';
const WRONG_PASSWORD_ACCOUNT = 'operator6@yagyeong.example';
const PLACE = '건대 맛의거리';
const API = '/api/v1';

const stamp = Date.now().toString(36);
const SLOT_TITLE = `API 자리 ${stamp}`;
const CONTENT_TITLE = `API 달빛 마켓 ${stamp}`;
// 가장 작은 PNG(1×1)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** 오늘(KST)에서 n일 뒤의 YYYY-MM-DD */
function kstDate(plusDays: number): string {
  return new Date(Date.now() + 9 * 3600_000 + plusDays * 86400_000).toISOString().slice(0, 10);
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** 성공 봉투({ ok: true, data })인지 확인하고 data를 돌려준다. */
async function data<T = any>(res: APIResponse, status = 200): Promise<T> {
  expect(res.status(), await res.text()).toBe(status);
  const body = await res.json();
  expect(body.ok).toBe(true);
  return body.data as T;
}

/** 실패 봉투({ ok: false, message, fieldErrors? })인지 확인하고 본문을 돌려준다. */
async function failure(res: APIResponse, status: number): Promise<{ ok: false; message: string; fieldErrors?: Record<string, string> }> {
  expect(res.status(), await res.text()).toBe(status);
  const body = await res.json();
  expect(body.ok).toBe(false);
  expect(typeof body.message).toBe('string');
  return body;
}

async function login(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD } });
  // 토큰은 본문으로만 준다. 쿠키를 만들지 않는다.
  expect(res.headers()['set-cookie']).toBeUndefined();
  const d = await data(res);
  expect(d.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
  expect(new Date(d.expiresAt).getTime()).toBeGreaterThan(Date.now() + 13 * 86400_000);
  expect(d.user.email).toBe(email);
  return d.token;
}

test.describe.configure({ mode: 'serial' });

let managerToken = '';
let operatorToken = '';
let placeId = '';
let slotId = '';
let applicationId = '';

test.afterAll(async ({ playwright, baseURL }) => {
  // 만든 슬롯은 취소해 둔다(중간에 실패했어도). 이미 취소됐으면 409가 온다.
  if (!slotId || !managerToken) return;
  const ctx = await playwright.request.newContext({ baseURL });
  await ctx.post(`${API}/manage/slots/${slotId}/events`, { headers: bearer(managerToken), data: { event: 'CANCEL', reason: 'API 테스트 정리' } });
  await ctx.dispose();
});

test('로그인하면 토큰을 받고, 그 토큰으로 내 정보를 본다', async ({ request }) => {
  operatorToken = await login(request, OPERATOR);
  managerToken = await login(request, MANAGER);

  const me = await data(await request.get(`${API}/me`, { headers: bearer(operatorToken) }));
  expect(me.user).toMatchObject({ email: OPERATOR, role: 'OPERATOR', status: 'ACTIVE', isSample: true });
  expect(me.operatorProfile.displayName).toBeTruthy();
  expect(typeof me.operatorProfile.isSample).toBe('boolean');
  expect(typeof me.unreadNotifications).toBe('number');
  expect(me.verifications).toBeDefined();

  const manager = await data(await request.get(`${API}/me`, { headers: bearer(managerToken) }));
  expect(manager.user.role).toBe('VENUE_MANAGER');
  expect(manager.operatorProfile).toBeNull();

  // 토큰이 없거나 틀리면 401
  await failure(await request.get(`${API}/me`), 401);
  await failure(await request.get(`${API}/me`, { headers: bearer('not-a-real-token') }), 401);
});

test('비밀번호가 틀리면 401이고, 형식이 틀리면 400과 항목별 오류가 온다', async ({ request }) => {
  const wrong = await failure(await request.post(`${API}/auth/login`, { data: { email: WRONG_PASSWORD_ACCOUNT, password: 'wrong-password-1' } }), 401);
  expect(wrong.message).toContain('이메일 또는 비밀번호');
  expect(JSON.stringify(wrong)).not.toContain('token');

  const invalid = await failure(await request.post(`${API}/auth/login`, { data: { email: 'not-an-email' } }), 400);
  expect(invalid.fieldErrors?.email).toBeTruthy();
  expect(invalid.fieldErrors?.password).toBeTruthy();

  await failure(await request.post(`${API}/auth/login`, { headers: { 'content-type': 'application/json' }, data: '{not json' }), 400);
});

test('시민용 조회는 로그인 없이 된다', async ({ request }) => {
  const meta = await data(await request.get(`${API}/meta`));
  expect(meta.fees.platformFeePct).toBe(3);
  expect(meta.flags).toHaveProperty('foodContent');
  expect(meta.contentTypes.map((c: { key: string }) => c.key)).toContain('GOODS');
  expect(meta.placeCategories.find((c: { key: string }) => c.key === 'NIGHT_MARKET').enabled).toBe(true);
  expect(meta.dataStamp).toHaveProperty('realtime');

  const feed = await data(await request.get(`${API}/events`));
  expect(feed.events.length).toBeGreaterThan(0);
  expect(feed.counts.NOW + feed.counts.SOON + feed.counts.WEEK).toBe(feed.events.length);
  const ev = feed.events[0];
  // 값만 온다: 유형은 키, 시각은 ISO-8601 UTC, 예시 표시는 빠지지 않는다
  expect(ev.typeKey).toMatch(/^[A-Z]+$/);
  expect(ev.startAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  expect(['NOW', 'SOON', 'WEEK']).toContain(ev.bucket);
  expect(typeof ev.isSample).toBe('boolean');
  expect(ev.sample).toBe(ev.isSample || ev.place.isSample);
  expect(typeof ev.recommended).toBe('boolean');
  expect(Array.isArray(ev.ages)).toBe(true);
  const withLive = feed.events.find((e: { live: unknown }) => e.live);
  if (withLive) {
    expect(['LIVE', 'SAMPLE']).toContain(withLive.live.source);
    expect(typeof withLive.live.stale).toBe('boolean');
  }

  const detail = await data(await request.get(`${API}/events/${ev.id}`));
  expect(detail.id).toBe(ev.id);
  expect(detail.place.rules.noise).toBeTruthy();
  expect(detail.operatorRating).toHaveProperty('count');
  await failure(await request.get(`${API}/events/does-not-exist`), 404);

  const byIds = await data(await request.get(`${API}/events?ids=${ev.id},nope`));
  expect(byIds.events.map((e: { id: string }) => e.id)).toEqual([ev.id]);

  const place = await data(await request.get(`${API}/places/${ev.place.id}`));
  expect(place.name).toBe(ev.place.name);
  expect(typeof place.isSample).toBe('boolean');
  expect(Array.isArray(place.openSlots)).toBe(true);

  const board = await data(await request.get(`${API}/trail/board`));
  expect(typeof board.sample).toBe('boolean');
  expect(Array.isArray(board.board)).toBe(true);

  const next = await data(await request.get(`${API}/trail/next?from=${ev.id}`));
  for (const key of ['near', 'far', 'later']) expect(Array.isArray(next[key])).toBe(true);
  await failure(await request.get(`${API}/trail/next?from=nope`), 404);

  const score = await data(await request.get(`${API}/score?gu=${encodeURIComponent('마포구')}&category=FOOD`));
  expect(score).toMatchObject({ gu: '마포구', category: 'FOOD' });
  expect(score.points.length).toBeGreaterThan(0);
  expect(score.top.length).toBeLessThanOrEqual(20);
  const area = await data(await request.get(`${API}/score/${score.top[0].trdarCd}?category=FOOD`));
  expect(area.area.gu).toBe('마포구');
  expect(area.scored).toBe(true);
  expect(area.components.demand).toHaveProperty('pct');

  const slots = await data(await request.get(`${API}/slots`));
  expect(slots.slots.length).toBeGreaterThan(0);
  expect(slots.slots[0].status).toBe('RECRUITING');
  expect(slots.slots[0].sample).toBe(slots.slots[0].isSample || slots.slots[0].place.isSample);
  const slot = await data(await request.get(`${API}/slots/${slots.slots[0].id}`));
  // 로그인하지 않았으면 지원할 수 없고 이유가 온다
  expect(slot.viewer.loggedIn).toBe(false);
  expect(slot.canApply).toBe(false);
  expect(slot.cannotApplyReason).toBeTruthy();
  expect(typeof slot.place.permitVerified).toBe('boolean');

  // 없는 경로도 같은 봉투로 답한다
  await failure(await request.get(`${API}/no-such-endpoint`), 404);
});

test('셀러는 거점 관리 API를 쓸 수 없다', async ({ request }) => {
  const home = await data(await request.get(`${API}/manage/home`, { headers: bearer(managerToken) }));
  const place = home.places.find((p: { name: string }) => p.name === PLACE);
  expect(place, `${PLACE} 거점이 관리 홈에 있어야 한다`).toBeTruthy();
  placeId = place.id;
  expect(typeof place.isSample).toBe('boolean');
  expect(place.slotCounts).toHaveProperty('RECRUITING');

  const op = bearer(operatorToken);
  await failure(await request.get(`${API}/manage/home`, { headers: op }), 403);
  await failure(await request.get(`${API}/manage/places/${placeId}`, { headers: op }), 403);
  await failure(await request.get(`${API}/manage/places/${placeId}/report`, { headers: op }), 403);
  await failure(await request.post(`${API}/manage/places/${placeId}/slots`, { headers: op, data: { title: '셀러가 올린 자리' } }), 403);
  // 로그인하지 않으면 401
  await failure(await request.get(`${API}/manage/home`), 401);
  // 호스트는 셀러 화면을 쓸 수 없다
  await failure(await request.get(`${API}/operator/home`, { headers: bearer(managerToken) }), 403);
});

test('입력이 맞지 않으면 400과 항목별 오류가 온다', async ({ request }) => {
  const res = await failure(await request.post(`${API}/manage/places/${placeId}/slots`, { headers: bearer(managerToken), data: { title: 'x', feeType: 'FEE', allowedTypes: [] } }), 400);
  expect(res.message).toBe('입력한 내용을 다시 확인해 주세요.');
  expect(res.fieldErrors?.title).toContain('2자 이상');
  expect(res.fieldErrors?.date).toBeTruthy();
  expect(res.fieldErrors?.allowedTypes).toBeTruthy();
});

test('API만으로 슬롯 등록 → 지원 → 모집 마감 → 수락까지 하면 시민 목록에 나온다', async ({ request }) => {
  const mg = bearer(managerToken);
  const op = bearer(operatorToken);

  // 1) 호스트가 슬롯을 올린다(시민 화면의 "이번 주"에 들어오도록 3일 뒤)
  const slot = await data(
    await request.post(`${API}/manage/places/${placeId}/slots`, {
      headers: mg,
      data: { title: SLOT_TITLE, date: kstDate(3), startTime: '19:00', endTime: '22:00', allowedTypes: ['GOODS', 'PERFORMANCE'], areaSqm: 12, hasPower: true, hasWater: false, feeType: 'FREE', deadlineDate: kstDate(1), deadlineTime: '23:59', rainPlan: 'POSTPONE', note: 'API 테스트로 만든 슬롯' },
    }),
    201,
  );
  slotId = slot.id;
  expect(slot).toMatchObject({ title: SLOT_TITLE, status: 'RECRUITING', feeType: 'FREE', isSample: false, hasPower: true, hasWater: false });
  // 한국 시각 19:00은 UTC 10:00
  expect(slot.startAt).toBe(`${kstDate(3)}T10:00:00.000Z`);

  // 2) 셀러가 찾아서 지원한다
  const found = await data(await request.get(`${API}/slots?gu=${encodeURIComponent('광진구')}&type=GOODS`, { headers: op }));
  expect(found.slots.map((s: { id: string }) => s.id)).toContain(slotId);
  const before = await data(await request.get(`${API}/slots/${slotId}`, { headers: op }));
  expect(before.canApply).toBe(true);
  expect(before.myApplication).toBeNull();
  expect(before.terms.rulesText).toContain('소음');

  const invalid = await failure(await request.post(`${API}/slots/${slotId}/applications`, { headers: op, data: { contentType: 'GOODS', title: CONTENT_TITLE, intro: '짧음', plan: '짧음', agreeRules: false } }), 400);
  expect(invalid.fieldErrors?.agreeRules).toContain('동의');
  expect(invalid.fieldErrors?.intro).toBeTruthy();

  const application = await data(
    await request.post(`${API}/slots/${slotId}/applications`, {
      headers: op,
      data: { contentType: 'GOODS', title: CONTENT_TITLE, intro: 'API 테스트로 만든 마켓 소개입니다. 손으로 만든 소품을 팔아요.', plan: '테이블 두 개로 운영하고 22시 전에 철수합니다.', targetAges: ['A20', 'A30'], agreeRules: true },
    }),
    201,
  );
  applicationId = application.id;
  expect(application).toMatchObject({ status: 'SUBMITTED', contentType: 'GOODS', title: CONTENT_TITLE, isSample: false });
  // 같은 자리에 두 번 지원할 수 없다
  await failure(await request.post(`${API}/slots/${slotId}/applications`, { headers: op, data: { contentType: 'GOODS', title: CONTENT_TITLE, intro: 'API 테스트로 만든 마켓 소개입니다.', plan: '테이블 두 개로 운영합니다.', agreeRules: true } }), 403);

  const opHome = await data(await request.get(`${API}/operator/home`, { headers: op }));
  const pending = opHome.applications.pending.find((a: { id: string }) => a.id === applicationId);
  expect(pending).toMatchObject({ status: 'SUBMITTED', canWithdraw: true });
  expect(pending.slot.title).toBe(SLOT_TITLE);

  // 3) 호스트가 지원자를 보고, 모집을 마감한 뒤 수락한다
  const reviewing = await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }));
  expect(reviewing.candidates).toHaveLength(1);
  expect(reviewing.candidates[0]).toMatchObject({ id: applicationId, title: CONTENT_TITLE });
  expect(reviewing.candidates[0].history).toHaveProperty('runs');
  expect(reviewing.candidates[0].verified).toHaveProperty('business');
  expect(reviewing.availableEvents).toEqual(['CLOSE_RECRUITING', 'CANCEL']);
  expect(reviewing.canAccept).toBe(false);

  // 모집중에는 수락할 수 없다
  await failure(await request.post(`${API}/manage/applications/${applicationId}/decision`, { headers: mg, data: { decision: 'accept', agreeRules: true } }), 409);
  expect(await data(await request.post(`${API}/manage/slots/${slotId}/events`, { headers: mg, data: { event: 'CLOSE_RECRUITING' } }))).toMatchObject({ status: 'REVIEWING' });
  // 운영 규칙 확인 없이는 확정할 수 없다
  const noAgree = await failure(await request.post(`${API}/manage/applications/${applicationId}/decision`, { headers: mg, data: { decision: 'accept' } }), 400);
  expect(noAgree.fieldErrors?.agreeRules).toBeTruthy();
  // 셀러는 남의 지원서를 결정할 수 없다
  await failure(await request.post(`${API}/manage/applications/${applicationId}/decision`, { headers: op, data: { decision: 'accept', agreeRules: true } }), 403);
  expect(await data(await request.post(`${API}/manage/applications/${applicationId}/decision`, { headers: mg, data: { decision: 'accept', agreeRules: true } }))).toMatchObject({ slotId, status: 'ACCEPTED' });

  const confirmed = await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }));
  expect(confirmed.slot.status).toBe('CONFIRMED');
  expect(confirmed.accepted.id).toBe(applicationId);
  expect(confirmed.agreements).toHaveLength(2);
  expect(confirmed.settlement.status).toBe('NOT_REQUIRED');

  // 4) 시민 목록과 상세에 나온다
  const feed = await data(await request.get(`${API}/events`));
  const ev = feed.events.find((e: { id: string }) => e.id === slotId);
  expect(ev, '확정된 슬롯이 GET /events에 있어야 한다').toBeTruthy();
  expect(ev).toMatchObject({ title: CONTENT_TITLE, typeKey: 'GOODS', bucket: 'WEEK', isSample: false, ages: ['A20', 'A30'] });
  expect(ev.place.name).toBe(PLACE);
  // 슬롯은 새로 만든 것이지만 거점이 예시이므로 예시로 표시된다
  expect(ev.sample).toBe(true);
  expect((await data(await request.get(`${API}/events/${slotId}`))).title).toBe(CONTENT_TITLE);

  // 셀러의 확정 일정에도 나온다
  const after = await data(await request.get(`${API}/operator/home`, { headers: op }));
  expect(after.upcoming.map((a: { id: string }) => a.id)).toContain(applicationId);
});

test('방문 확인을 남기면 건수가 늘고, 같은 기기 값으로는 한 번만 센다', async ({ request }) => {
  const mg = bearer(managerToken);
  const view = await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }));
  expect(view.checkin.count).toBe(0);
  expect(view.checkin.url).toContain(`/c/${view.checkin.code}`);
  const code: string = view.checkin.code;

  const info = await data(await request.get(`${API}/checkins/${code}`));
  expect(info).toMatchObject({ slotId, title: CONTENT_TITLE, open: true, closedCode: null, sample: true });
  // 화면을 여는 것만으로는 기록되지 않는다
  expect((await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }))).checkin.count).toBe(0);

  const bad = await failure(await request.post(`${API}/checkins/${code}`, { data: { token: 'short' } }), 400);
  expect(bad.fieldErrors?.token).toBeTruthy();

  const token = `e2e-api-${stamp}-device-0001`;
  expect(await data(await request.post(`${API}/checkins/${code}`, { data: { token, reason: 'FOR_CONTENT', nextAction: 'CAFE' } }))).toEqual({ slotId, already: false });
  expect(await data(await request.post(`${API}/checkins/${code}`, { data: { token, reason: 'ALREADY_HERE' } }))).toEqual({ slotId, already: true });

  const counted = await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }));
  expect(counted.checkin.count).toBe(1);
  expect(counted.runSummary.checkins).toBe(1);
  expect(counted.runSummary.forContent).toMatchObject({ k: 1, n: 1 });

  await failure(await request.get(`${API}/checkins/no-such-code`), 404);
});

test('쿠키로 인증한 변경 요청은 같은 출처에서만 받고, Bearer 요청은 출처를 보지 않는다', async ({ request, baseURL }) => {
  // 세션 쿠키와 Bearer 토큰은 같은 세션이다.
  const cookie = { cookie: `bamjari_session=${operatorToken}` };
  expect((await data(await request.get(`${API}/me`, { headers: cookie }))).user.email).toBe(OPERATOR);
  // 쿠키 + 다른 출처(또는 출처 없음)의 변경 요청은 거부한다
  await failure(await request.post(`${API}/notifications/read`, { headers: cookie }), 403);
  await failure(await request.post(`${API}/notifications/read`, { headers: { ...cookie, origin: 'https://evil.example' } }), 403);
  await data(await request.post(`${API}/notifications/read`, { headers: { ...cookie, origin: baseURL! } }));
  // Bearer는 저절로 붙는 자격이 아니므로 출처가 없어도, 달라도 된다
  await data(await request.post(`${API}/notifications/read`, { headers: bearer(operatorToken) }));
  await data(await request.post(`${API}/notifications/read`, { headers: { ...bearer(operatorToken), origin: 'https://evil.example' } }));
  // Bearer 헤더가 있으면 쿠키는 보지 않는다(틀린 토큰 + 맞는 쿠키 = 401)
  await failure(await request.get(`${API}/me`, { headers: { ...cookie, ...bearer('not-a-real-token') } }), 401);

  const inbox = await data(await request.get(`${API}/notifications`, { headers: bearer(operatorToken) }));
  expect(inbox.unread).toBe(0);
  expect(inbox.items[0]).toHaveProperty('type');
});

test('서류는 Bearer 토큰으로 올리고, 올린 사람만 볼 수 있다', async ({ request }) => {
  const op = bearer(operatorToken);
  await failure(await request.post(`${API}/verifications`, { multipart: { kind: 'OPERATOR_BUSINESS', file: { name: 'doc.png', mimeType: 'image/png', buffer: PNG } } }), 401);
  const v = await data(
    await request.post(`${API}/verifications`, { headers: op, multipart: { kind: 'OPERATOR_BUSINESS', note: 'API 테스트 서류', file: { name: 'doc.png', mimeType: 'image/png', buffer: PNG } } }),
    201,
  );
  expect(v).toMatchObject({ kind: 'OPERATOR_BUSINESS', status: 'PENDING', isSample: false });
  const me = await data(await request.get(`${API}/me`, { headers: op }));
  expect(me.verifications.OPERATOR_BUSINESS).toMatchObject({ id: v.id, status: 'PENDING', hasFile: true });

  for (const path of [`${API}/verifications/${v.id}/file`, `/api/verifications/${v.id}/file`]) {
    const mine = await request.get(path, { headers: op });
    expect(mine.status()).toBe(200);
    expect(mine.headers()['content-type']).toBe('image/webp');
    expect(mine.headers()['cache-control']).toContain('no-store');
    // 다른 사람에게는 있는지 없는지도 알려 주지 않고, 로그인하지 않으면 401
    expect((await request.get(path, { headers: bearer(managerToken) })).status()).toBe(404);
    expect((await request.get(path)).status()).toBe(401);
  }
  // 거점 서류는 그 거점을 관리하는 사람만 낼 수 있다
  await failure(await request.post(`${API}/verifications`, { headers: op, multipart: { kind: 'PLACE_PERMIT', placeId, file: { name: 'doc.png', mimeType: 'image/png', buffer: PNG } } }), 403);
});

test('슬롯을 취소하면 시민 목록에서 빠지고, 로그아웃하면 토큰을 쓸 수 없다', async ({ request }) => {
  const mg = bearer(managerToken);
  expect(await data(await request.post(`${API}/manage/slots/${slotId}/events`, { headers: mg, data: { event: 'CANCEL', reason: 'API 테스트 정리' } }))).toMatchObject({ status: 'CANCELLED' });
  const feed = await data(await request.get(`${API}/events`));
  expect(feed.events.some((e: { id: string }) => e.id === slotId)).toBe(false);
  await failure(await request.get(`${API}/events/${slotId}`), 404);
  // 취소된 일정은 방문 확인을 받지 않는다
  const view = await data(await request.get(`${API}/manage/slots/${slotId}`, { headers: mg }));
  expect(view.slot).toMatchObject({ status: 'CANCELLED', cancelReason: 'API 테스트 정리' });
  expect(view.availableEvents).toEqual([]);

  await data(await request.post(`${API}/auth/logout`, { headers: bearer(operatorToken) }));
  await failure(await request.get(`${API}/me`, { headers: bearer(operatorToken) }), 401);
  await data(await request.post(`${API}/auth/logout`, { headers: mg }));
  await failure(await request.get(`${API}/manage/home`, { headers: mg }), 401);
  managerToken = '';
});
