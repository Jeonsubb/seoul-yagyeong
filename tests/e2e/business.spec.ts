import { expect, test, type Page } from '@playwright/test';

// 사업 모델: 수익 배분(고정 비용 없이 매출의 일부를 거점과 플랫폼이 받는다)과 음식 유형의 설비 조건.
const PASSWORD = 'yagyeong1234';

function kstDate(plusDays: number): string {
  return new Date(Date.now() + 9 * 3600_000 + plusDays * 86400_000).toISOString().slice(0, 10);
}

async function login(page: Page, email: string) {
  await page.addInitScript(() => {
    for (const r of ['citizen', 'operator', 'manager']) localStorage.setItem(`bamjari:onboarded:${r}`, '1');
  });
  await page.goto('/login');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('조리 설비가 있는 거점에서는 음식 유형과 수익 배분으로 슬롯을 올릴 수 있다', async ({ page }) => {
  await login(page, 'manager2@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /건대 맛의거리/ }).click();
  await page.getByRole('link', { name: '슬롯 올리기' }).first().click();
  const title = `E2E 수익 배분 ${Date.now().toString(36)}`;
  await page.getByLabel('자리 이름').fill(title);
  await page.locator(`[data-picker=\"date\"] [data-date=\"${kstDate(5)}\"]`).click();
  await page.locator(`[data-picker=\"deadlineDate\"] [data-date=\"${kstDate(2)}\"]`).click();
  await page.getByRole('radio', { name: '다른 날로 미뤄요' }).check();
  // 이 예시 거점은 조리 설비가 있는 곳으로 표시돼 있어 음식 유형을 고를 수 있다
  await expect(page.getByRole('checkbox', { name: /음식/ })).toBeEnabled();
  await page.getByRole('checkbox', { name: /음식/ }).check();
  await page.getByRole('radio', { name: '수익 배분' }).check();
  await page.getByLabel('거점이 받는 비율(%)').fill('10');
  await expect(page.getByText('셀러는 매출의 13%를 내요')).toBeVisible();
  // 상한을 넘는 비율은 서버가 거부한다
  await page.getByLabel('거점이 받는 비율(%)').fill('45');
  await page.getByRole('button', { name: '슬롯 올리기' }).click();
  await expect(page.getByText('거점 몫은 30%까지 정할 수 있어요.')).toBeVisible();
  await page.getByLabel('거점이 받는 비율(%)').fill('10');
  await page.getByRole('button', { name: '슬롯 올리기' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('저장했어!');
  await dialog.getByRole('button', { name: '확인' }).click();
  await page.waitForURL(/\/manage\/slots\//);
  await expect(page.getByText('수익 배분 13%')).toBeVisible();
  await expect(page.getByText(/음식/).first()).toBeVisible();

  // 셀러에게는 고정 비용이 없다는 설명이 보인다
  await page.goto(new URL(page.url()).pathname.replace('/manage', ''));
  await expect(page.getByText('매출의 13% (거점 10% + 플랫폼 3%)')).toBeVisible();
  await expect(page.getByText('매출이 없으면 내지 않아요')).toBeVisible();

  // 정리: 테스트가 만든 모집 슬롯을 취소한다
  await page.goBack();
  await page.getByText('이 슬롯 취소하기').first().click();
  await page.getByLabel('취소 사유').fill('E2E 테스트 정리');
  await page.getByRole('button', { name: '이 슬롯 취소하기' }).click();
  await expect(page.getByText(/취소된 슬롯이에요/)).toBeVisible();
});

test('조리 설비가 없는 거점에서는 음식 유형을 고를 수 없다', async ({ page }) => {
  await login(page, 'manager@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /사당오락 달빛야장/ }).click();
  await page.getByRole('link', { name: '슬롯 올리기' }).first().click();
  await expect(page.getByRole('checkbox', { name: /음식/ })).toBeDisabled();
  await expect(page.getByText('서류 확인 필요')).toBeVisible();
});

test('셀러가 매출을 신고하면 거점·플랫폼·셀러 몫이 계산된다', async ({ page }) => {
  // 수익 배분 예시 슬롯을 운영한 예시 계정을 찾는다(시드의 배정에 따라 달라진다)
  let found = false;
  for (const email of ['operator@yagyeong.example', 'operator2@yagyeong.example', 'operator3@yagyeong.example', 'operator4@yagyeong.example']) {
    await page.context().clearCookies();
    await login(page, email);
    if (await page.getByRole('heading', { name: /매출 신고/ }).count()) {
      found = true;
      break;
    }
  }
  test.skip(!found, '정산 전인 수익 배분 예시 슬롯이 없어요.');
  const card = page.getByRole('region', { name: /매출 신고/ }).getByRole('listitem').first();
  const form = card.getByRole('form', { name: '매출 신고' });

  // 빈 칸은 0원으로 받아들이지 않는다
  await form.getByLabel('이번 운영의 매출(원)').fill('');
  await form.getByRole('button', { name: /매출 (다시 )?신고/ }).click();
  await expect(card.getByText('매출을 적어 주세요.')).toBeVisible();

  await form.getByLabel('이번 운영의 매출(원)').fill('200000');
  await form.getByRole('button', { name: /매출 (다시 )?신고/ }).click();
  await expect(card.getByText('매출을 신고했어요.')).toBeVisible();
  // 예시 슬롯의 거점 몫은 7%, 플랫폼 수수료는 3%다
  await expect(card.getByText('200,000원')).toBeVisible();
  await expect(card.getByText('14,000원')).toBeVisible();
  await expect(card.getByText('6,000원')).toBeVisible();
  await expect(card.getByText('180,000원')).toBeVisible();
});

test('운영자는 플랫폼 수익을 실제와 예시로 나눠 본다', async ({ page }) => {
  await login(page, 'admin@yagyeong.example');
  const rev = page.getByRole('region', { name: '플랫폼 수익' });
  await expect(rev).toBeVisible();
  await expect(rev.getByText('실제 운영 · 플랫폼 수수료')).toBeVisible();
  // 예시 운영의 금액은 실제 수익과 합쳐지지 않고 따로 표시된다
  await expect(rev.getByText(/실제 수익이 아니에요/)).toBeVisible();
  // 넓은 표가 화면 폭을 밀어내지 않는다(밀어내면 가운데 정렬된 상단 바와 탭 바가 한쪽으로 치우친다)
  expect(await page.evaluate(() => window.innerWidth)).toBe(page.viewportSize()!.width);
});
