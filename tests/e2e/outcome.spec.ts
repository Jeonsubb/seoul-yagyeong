import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

// 야간 성과 루프: 방문 확인(QR, 로그인 없음)과 현장 기록.
// 설계: docs/designs/night-outcome-loop.md
const PASSWORD = 'yagyeong1234';
const MANAGER = 'manager@yagyeong.example';
const OPERATOR = 'operator@yagyeong.example';
const PLACE = '사당오락 달빛야장';

const stamp = Date.now().toString(36);
const REAL_PLACE = `E2E 실제 거점 ${stamp}`;
const REAL_SLOT = `E2E 성과 자리 ${stamp}`;
const REAL_CONTENT = `E2E 성과 공연 ${stamp}`;

function kstDate(plusDays: number): string {
  return new Date(Date.now() + 9 * 3600_000 + plusDays * 86400_000).toISOString().slice(0, 10);
}

async function newContext(browser: Browser): Promise<BrowserContext> {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    for (const r of ['citizen', 'operator', 'manager']) localStorage.setItem(`bamjari:onboarded:${r}`, '1');
  });
  return ctx;
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

async function closeCelebrate(page: Page, title: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(title);
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(dialog).toBeHidden();
}

/** 예시 거점의 슬롯 목록에서 주어진 상태의 첫 슬롯 화면으로 간다. */
async function openSampleSlot(page: Page, status: RegExp, index = 0) {
  await page.goto('/manage');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: new RegExp(PLACE) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PLACE);
  await page.getByRole('region', { name: status }).getByRole('link').nth(index).click();
  await page.waitForURL(/\/manage\/slots\//);
}

/** 방문 확인 주소의 경로(/c/코드)와 지금까지의 건수 */
async function readCheckin(page: Page): Promise<{ path: string; count: number }> {
  const href = await page.getByTestId('checkin-url').getAttribute('href');
  const count = Number((await page.getByTestId('checkin-count').innerText()).replace(/[^0-9]/g, ''));
  return { path: new URL(href!).pathname, count };
}

test.describe.configure({ mode: 'serial' });

let manager: Page;
let operator: Page;

test.beforeAll(async ({ browser }) => {
  manager = await (await newContext(browser)).newPage();
  operator = await (await newContext(browser)).newPage();
  await login(manager, MANAGER);
  await login(operator, OPERATOR);
});

test.afterAll(async () => {
  await manager?.context().close();
  await operator?.context().close();
});

test('시민이 로그인 없이 방문 확인을 남기고, 같은 기기로는 한 번만 남긴다', async ({ browser }) => {
  await openSampleSlot(manager, /^확정/);
  await expect(manager.getByRole('img', { name: '방문 확인 QR 코드' })).toBeVisible();
  const before = await readCheckin(manager);
  expect(before.path).toMatch(/^\/c\/[A-Za-z0-9_-]{8,}$/);

  const ctx = await newContext(browser);
  const citizen = await ctx.newPage();
  await citizen.goto(before.path);
  await expect(citizen.getByRole('link', { name: '로그인' })).toBeVisible();
  // 화면을 여는 것만으로는 기록되지 않는다
  await manager.reload();
  expect((await readCheckin(manager)).count).toBe(before.count);

  await citizen.getByText('이 콘텐츠 때문에', { exact: true }).click();
  await expect(citizen.getByRole('radio', { name: '이 콘텐츠 때문에' })).toBeChecked();
  await citizen.getByText('근처에서 식사·술', { exact: true }).click();
  await citizen.getByRole('button', { name: '다녀왔어요' }).click();
  await closeCelebrate(citizen, '다녀갔구나!');
  // 도장판으로 이동하고 오늘 밤 첫 도장이 찍힌다
  await citizen.waitForURL(/\/stamps\?from=/);
  await expect(citizen.getByRole('heading', { level: 1, name: '밤 도장판' })).toBeVisible();
  await expect(citizen.getByText('오늘 밤 첫 불을 켰어!')).toBeVisible();
  await expect(citizen.getByRole('heading', { name: '다음은 여기 어때?' })).toBeVisible();
  await expect(citizen.getByRole('heading', { name: '오늘 밤 지나온 길' })).toBeVisible();

  await manager.reload();
  expect((await readCheckin(manager)).count).toBe(before.count + 1);

  // 같은 기기로 다시 열면 폼 대신 안내가 나온다
  await citizen.goto(before.path);
  await expect(citizen.getByText('이미 확인했어요')).toBeVisible();
  await expect(citizen.getByRole('button', { name: '다녀왔어요' })).toHaveCount(0);
  await manager.reload();
  expect((await readCheckin(manager)).count).toBe(before.count + 1);
  await ctx.close();
});

test('두 곳을 이어 가면 도장판에 길이 이어지고, 도장은 기기에서 지울 수 있다', async ({ browser }) => {
  const paths: string[] = [];
  for (const i of [0, 1]) {
    await openSampleSlot(manager, /^확정/, i);
    paths.push((await readCheckin(manager)).path);
  }
  expect(paths[0]).not.toBe(paths[1]);

  const ctx = await newContext(browser);
  const citizen = await ctx.newPage();
  // 처음에는 도장이 없다
  await citizen.goto('/stamps');
  await expect(citizen.getByText('오늘 밤 도장이 아직 없어.')).toBeVisible();
  await expect(citizen.getByRole('heading', { name: /내가 불 켠 동네/ })).toContainText('0 / 25');

  for (const path of paths) {
    await citizen.goto(path);
    await citizen.getByRole('button', { name: '다녀왔어요' }).click();
    await closeCelebrate(citizen, '다녀갔구나!');
    await citizen.waitForURL(/\/stamps\?from=/);
  }
  await expect(citizen.getByText('두 곳째야!')).toBeVisible();
  await expect(citizen.getByRole('img', { name: '오늘 밤 도장 2개, 목표 3개' })).toBeVisible();
  const trail = citizen.getByRole('region', { name: '오늘 밤 지나온 길' });
  await expect(trail.getByRole('listitem')).toHaveCount(2);
  await expect(citizen.getByRole('heading', { name: /내가 불 켠 동네/ })).toContainText('1 / 25');
  // 동네 순위는 개인이 아니라 자치구 단위이고, 예시 운영의 집계에는 예시 표시가 붙는다
  const board = citizen.getByRole('region', { name: /이번 주 불 밝은 동네/ });
  await expect(board).toBeVisible();
  // 첫 화면의 입구에도 반영된다
  await citizen.goto('/');
  await expect(citizen.getByRole('link', { name: /밤 도장판.*오늘 밤 2곳 이어가는 중/ })).toBeVisible();

  await citizen.goto('/stamps');
  await citizen.getByRole('button', { name: '도장 모두 지우기' }).click();
  await citizen.getByRole('button', { name: '지우기', exact: true }).click();
  await expect(citizen.getByText('오늘 밤 도장이 아직 없어.')).toBeVisible();
  await ctx.close();
});

test('없는 방문 확인 주소는 찾을 수 없다고 나온다', async ({ page }) => {
  await page.goto('/c/AAAAAAAAAAA');
  await expect(page.getByText('여긴 불이 꺼진 자리예요')).toBeVisible();
  await expect(page.getByRole('button', { name: '다녀왔어요' })).toHaveCount(0);
});

test('호스트가 현장 기록을 남기면 성과 요약에 반영된다', async () => {
  await openSampleSlot(manager, /^(운영완료|정산완료)/);
  await expect(manager.getByRole('heading', { name: /이 밤의 성과/ })).toBeVisible();
  const form = manager.getByRole('form', { name: '현장 기록' });

  // 잘못된 값은 서버가 거부한다
  await form.getByLabel('현장 인원').fill('-3');
  await form.getByRole('button', { name: '현장 기록 저장' }).click();
  await expect(manager.getByText('현장 인원은(는) 0 이상이어야 해요.')).toBeVisible();

  await form.getByLabel('현장 인원').fill('987');
  await form.getByRole('radio', { name: '도움 됨' }).check();
  await form.getByLabel('민원 건수').fill('0');
  await form.getByRole('button', { name: '현장 기록 저장' }).click();
  await expect(manager.getByText('현장 기록을 저장했어요.')).toBeVisible();
  await expect(manager.getByText('987명')).toBeVisible();

  // 방문 확인이 현장 인원보다 많으면 "확인 필요"가 뜬다
  await form.getByLabel('현장 인원').fill('1');
  await form.getByRole('button', { name: '현장 기록 저장' }).click();
  await expect(manager.getByText('확인 필요')).toBeVisible();
  await form.getByLabel('현장 인원').fill('987');
  await form.getByRole('button', { name: '현장 기록 저장' }).click();
  await expect(manager.getByText('확인 필요')).toHaveCount(0);
});

test('셀러는 자기 성과를 보고, 남의 슬롯 관리 화면에는 들어갈 수 없다', async () => {
  await operator.goto('/operator');
  await expect(operator.getByRole('heading', { name: /내 성과/ })).toBeVisible();
  await operator.goto(new URL(manager.url()).pathname);
  await expect(operator).toHaveURL(/\/forbidden/);
});

test('실제 슬롯은 시작 30분 전까지 방문 확인이 열리지 않는다', async ({ browser }) => {
  test.setTimeout(120_000);
  // 예시가 아닌 거점을 새로 만든다(시드 거점은 모두 예시라 시간 제한이 없다)
  await manager.goto('/manage/places/new');
  await manager.getByLabel('거점 이름').fill(REAL_PLACE);
  await manager.getByLabel('소개').fill('E2E 테스트가 만든 실제(예시 아님) 거점입니다. 테스트 뒤에는 지워도 됩니다.');
  await manager.getByLabel('주소').fill('서울 동작구 테스트로 1');
  await manager.getByLabel('자치구').selectOption('동작구');
  await manager.getByLabel('위도').fill('37.4766');
  await manager.getByLabel('경도').fill('126.9816');
  await manager.getByLabel('소음').fill('앰프는 한 대만 씁니다.');
  await manager.getByLabel('마감 시간').fill('22시까지 정리합니다.');
  await manager.getByLabel('청결·원상복구').fill('쓰레기는 되가져갑니다.');
  await manager.getByLabel('운영 근거').fill('상인회 운영 구역(테스트)');
  await manager.getByRole('button', { name: '등록하기' }).click();
  await closeCelebrate(manager, '저장했어!');
  await manager.waitForURL(/\/manage\/places\/[^/]+$/);

  await manager.getByRole('link', { name: '슬롯 올리기' }).first().click();
  await manager.getByLabel('자리 이름').fill(REAL_SLOT);
  await manager.locator(`[data-picker=\"date\"] [data-date=\"${kstDate(3)}\"]`).click();
  await manager.locator(`[data-picker=\"deadlineDate\"] [data-date=\"${kstDate(1)}\"]`).click();
  await manager.getByRole('radio', { name: '다른 날로 미뤄요' }).check();
  await manager.getByRole('checkbox', { name: '공연' }).check();
  await manager.getByRole('button', { name: '슬롯 올리기' }).click();
  await closeCelebrate(manager, '저장했어!');
  await manager.waitForURL(/\/manage\/slots\//);
  const slotPath = new URL(manager.url()).pathname;
  // 확정 전에는 방문 확인 QR이 없다
  await expect(manager.getByTestId('checkin-url')).toHaveCount(0);

  await operator.goto(slotPath.replace('/manage', ''));
  await operator.getByLabel('콘텐츠 유형').selectOption({ label: '공연' });
  await operator.getByLabel('콘텐츠 이름').fill(REAL_CONTENT);
  await operator.getByLabel('소개').fill('E2E 테스트로 만든 공연 소개입니다. 통기타 듀오가 연주해요.');
  await operator.getByLabel('운영 계획').fill('40분 공연을 두 번 진행하고 소형 앰프 한 대만 사용합니다.');
  await operator.getByRole('checkbox', { name: /운영 규칙/ }).check();
  await operator.getByRole('button', { name: '지원서 보내기' }).click();
  await closeCelebrate(operator, '지원 완료!');

  await manager.goto(slotPath);
  await manager.getByRole('button', { name: '모집 마감하고 심사 시작' }).click();
  await expect(manager.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('심사중');
  // 실제 슬롯의 심사에는 예시 운영의 수치가 섞이지 않는다
  await expect(manager.getByText('신규 · 아직 운영 기록이 없어요')).toBeVisible();
  await manager.getByText('이 팀으로 확정하기').click();
  await manager.getByRole('checkbox', { name: /운영 규칙/ }).check();
  await manager.getByRole('button', { name: '수락하고 확정' }).click();
  await closeCelebrate(manager, '확정했어!');

  const { path } = await readCheckin(manager);
  const ctx = await newContext(browser);
  const citizen = await ctx.newPage();
  await citizen.goto(path);
  await expect(citizen.getByRole('heading', { level: 1 })).toHaveText(REAL_CONTENT);
  await expect(citizen.getByText('아직 열리지 않았어요.')).toBeVisible();
  await expect(citizen.getByRole('button', { name: '다녀왔어요' })).toHaveCount(0);
  await ctx.close();

  // 정리: 테스트가 만든 실제 일정이 시민 화면에 남지 않게 취소한다
  await manager.getByText('이 슬롯 취소하기').first().click();
  await manager.getByLabel('취소 사유').fill('E2E 테스트 정리');
  await manager.getByRole('button', { name: '이 슬롯 취소하기' }).click();
  await expect(manager.getByText(/취소된 슬롯이에요/)).toBeVisible();
  await expect(manager.getByTestId('checkin-url')).toHaveCount(0);
});
