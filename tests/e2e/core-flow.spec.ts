import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

// 핵심 흐름: 슬롯 등록 → 지원 → 확정 → 시민 화면 노출
// 시드된 예시 계정을 쓴다(prisma/seed.ts).
const PASSWORD = 'yagyeong1234';
const MANAGER = 'manager@yagyeong.example';
const OPERATOR = 'operator@yagyeong.example';
const PLACE = '사당오락 달빛야장';

/** 오늘(KST)에서 n일 뒤의 YYYY-MM-DD */
function kstDate(plusDays: number): string {
  return new Date(Date.now() + 9 * 3600_000 + plusDays * 86400_000).toISOString().slice(0, 10);
}

const stamp = Date.now().toString(36);
const SLOT_TITLE = `E2E 자리 ${stamp}`;
const CONTENT_TITLE = `E2E 달빛 공연 ${stamp}`;

async function newContext(browser: Browser): Promise<BrowserContext> {
  const ctx = await browser.newContext();
  // 첫 방문 안내는 별도 테스트에서 확인하므로 여기서는 닫힌 상태로 시작한다.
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
}

/** 관리 홈의 "내 거점" 목록에서 거점 상세로 들어간다("지금 할 일"의 슬롯 링크와 구분). */
async function openPlace(page: Page) {
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: new RegExp(PLACE) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PLACE);
}

async function closeCelebrate(page: Page, title: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(title);
  await expect(dialog.getByRole('img', { name: '축하하는 야치' })).toBeVisible();
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(dialog).toBeHidden();
}

test.describe.configure({ mode: 'serial' });

let manager: Page;
let operator: Page;
let slotUrl = '';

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

test('호스트가 슬롯을 등록한다', async () => {
  await expect(manager).toHaveURL(/\/manage$/);
  await openPlace(manager);
  await manager.getByRole('link', { name: '슬롯 올리기' }).click();

  await manager.getByLabel('자리 이름').fill(SLOT_TITLE);
  // 시민 화면의 "이번 주"(7일 이내)에 들어오도록 3일 뒤로 잡는다
  await manager.locator(`[data-picker=\"date\"] [data-date=\"${kstDate(3)}\"]`).click();
  await manager.locator(`[data-picker=\"deadlineDate\"] [data-date=\"${kstDate(1)}\"]`).click();
  await manager.getByRole('radio', { name: '다른 날로 미뤄요' }).check();
  await manager.getByRole('checkbox', { name: '공연' }).check();
  await manager.getByRole('checkbox', { name: '체험' }).check();
  // 음식 유형은 1단계에서 "준비 중"으로 비활성화돼 있다
  await expect(manager.getByRole('checkbox', { name: /음식/ })).toBeDisabled();
  await manager.getByRole('checkbox', { name: '전기' }).check();
  await manager.getByRole('radio', { name: '지원금 지급' }).check();
  await manager.getByLabel('셀러에게 주는 지원금(원)').fill('60000');
  await manager.getByRole('button', { name: '슬롯 올리기' }).click();

  await closeCelebrate(manager, '저장했어!');
  await manager.waitForURL(/\/manage\/slots\//);
  slotUrl = new URL(manager.url()).pathname;
  await expect(manager.getByRole('heading', { level: 1 })).toContainText(SLOT_TITLE);
  await expect(manager.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('모집중');
});

test('입력값이 잘못되면 서버가 거부하고 입력은 남는다', async () => {
  await manager.goto('/manage');
  await openPlace(manager);
  await manager.getByRole('link', { name: '슬롯 올리기' }).click();
  await manager.getByLabel('자리 이름').fill('검증 실패 테스트');
  // 허용 유형을 고르지 않고 제출
  await manager.getByRole('button', { name: '슬롯 올리기' }).click();
  await expect(manager.getByText('허용할 콘텐츠 유형을 하나 이상 골라 주세요.')).toBeVisible();
  await expect(manager.getByLabel('자리 이름')).toHaveValue('검증 실패 테스트');
});

test('셀러가 슬롯을 찾아 지원한다', async () => {
  const slotId = slotUrl.split('/').pop()!;
  await operator.goto('/slots?type=PERFORMANCE&gu=' + encodeURIComponent('동작구'));
  await operator.getByRole('link', { name: new RegExp(SLOT_TITLE) }).click();
  await expect(operator).toHaveURL(new RegExp(`/slots/${slotId}$`));

  await operator.getByLabel('콘텐츠 유형').selectOption({ label: '공연' });
  await operator.getByLabel('콘텐츠 이름').fill(CONTENT_TITLE);
  await operator.getByLabel('소개').fill('E2E 테스트로 만든 공연 소개입니다. 통기타 듀오가 연주해요.');
  await operator.getByLabel('운영 계획').fill('40분 공연을 두 번 진행하고 소형 앰프 한 대만 사용합니다.');

  // 운영 규칙에 동의하지 않으면 지원할 수 없다
  await operator.getByRole('button', { name: '지원서 보내기' }).click();
  await expect(operator.getByText('운영 규칙에 동의해야 지원할 수 있어요.')).toBeVisible();

  await operator.getByRole('checkbox', { name: /운영 규칙/ }).check();
  await operator.getByRole('button', { name: '지원서 보내기' }).click();
  await closeCelebrate(operator, '지원 완료!');
  await operator.waitForURL(/\/operator$/);
  await expect(operator.getByRole('heading', { name: '지원 현황' })).toBeVisible();
  await expect(operator.getByText(CONTENT_TITLE).first()).toBeVisible();
});

test('확정 전에는 시민 화면에 나오지 않는다', async ({ browser }) => {
  const ctx = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('오늘 밤');
  await expect(page.getByText(CONTENT_TITLE)).toHaveCount(0);
  await ctx.close();
});

test('호스트가 지원자를 심사해 확정한다', async () => {
  await manager.goto(slotUrl);
  await expect(manager.getByText(CONTENT_TITLE)).toBeVisible();
  // 모집중에는 확정할 수 없고, 마감 후에 가능하다
  await expect(manager.getByText('이 팀으로 확정하기')).toHaveCount(0);
  await manager.getByRole('button', { name: '모집 마감하고 심사 시작' }).click();
  await expect(manager.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('심사중');

  await manager.getByText('이 팀으로 확정하기').click();
  // 운영 규칙 확인 체크 없이는 확정되지 않는다
  await manager.getByRole('button', { name: '수락하고 확정' }).click();
  await expect(manager.getByText('확정하려면 체크해 주세요.')).toBeVisible();
  await manager.getByRole('checkbox', { name: /운영 규칙/ }).check();
  await manager.getByRole('button', { name: '수락하고 확정' }).click();
  await closeCelebrate(manager, '확정했어!');

  await expect(manager.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('확정');
  await expect(manager.getByRole('heading', { name: '확정된 셀러' })).toBeVisible();
  // 양쪽의 운영 규칙 동의가 기록된다
  await expect(manager.getByText('운영 규칙 동의 기록')).toBeVisible();
  await expect(manager.getByText(/\(셀러\)/)).toBeVisible();
  await expect(manager.getByText(/\(호스트\)/)).toBeVisible();
});

test('양쪽에 확정 알림이 간다', async () => {
  await operator.goto('/notifications');
  await expect(operator.getByText('확정됐어요! 오늘 밤 자리가 생겼어요').first()).toBeVisible();
  await expect(operator.getByText(new RegExp(CONTENT_TITLE)).first()).toBeVisible();
  await manager.goto('/notifications');
  await expect(manager.getByText('슬롯이 확정됐어요').first()).toBeVisible();
});

test('확정된 콘텐츠가 로그인 없이 시민 화면에 보인다', async ({ browser }) => {
  const ctx = await newContext(browser);
  const page = await ctx.newPage();
  await page.goto('/');
  // 로그인하지 않은 상태
  await expect(page.getByRole('link', { name: '로그인' })).toBeVisible();
  // 큰 그림 카드나 이번 주 목록에 있다. 이번 주 목록은 5개만 먼저 보이므로 펼친다
  const more = page.getByRole('button', { name: /^모두 보기/ });
  if (await more.count()) await more.click();
  const link = page.locator('main').getByRole('link', { name: CONTENT_TITLE }).first();
  await expect(link).toBeVisible();
  await expect(page.locator('main li').filter({ has: link })).toContainText(PLACE);

  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(CONTENT_TITLE);
  await expect(page.getByText(PLACE).first()).toBeVisible();
  // 찜: 로그인 없이 기기에 저장된다
  await page.getByRole('button', { name: new RegExp(`${CONTENT_TITLE} 찜하기`) }).click();
  await page.goto('/favorites');
  await expect(page.getByRole('article').filter({ hasText: CONTENT_TITLE })).toBeVisible();
  // 모든 페이지 하단 고지
  await expect(page.getByText('서울시 공식 서비스가 아니며')).toBeVisible();
  await ctx.close();
});

test('정리: 테스트가 만든 일정을 취소한다', async () => {
  // 남겨 두면 며칠 뒤 시민 화면의 "오늘 밤"에 시험 일정이 나온다
  await manager.goto(slotUrl);
  await manager.getByText('이 슬롯 취소하기').first().click();
  await manager.getByLabel('취소 사유').fill('E2E 테스트 정리');
  await manager.getByRole('button', { name: '이 슬롯 취소하기' }).click();
  await expect(manager.getByText(/취소된 슬롯이에요/)).toBeVisible();
});
