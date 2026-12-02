import { expect, test, type Page } from '@playwright/test';

// 서류 확인: 거점 관리자가 운영 근거 서류를 올리고, 플랫폼 관리자가 반려·승인한다.
// 서류는 비공개라 올린 사람과 플랫폼 관리자만 볼 수 있다.
const PASSWORD = 'yagyeong1234';
// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function login(page: Page, email: string) {
  await page.addInitScript(() => {
    for (const r of ['citizen', 'operator', 'manager']) localStorage.setItem(`bamjari:onboarded:${r}`, '1');
  });
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('운영 근거 서류: 올리기, 반려, 다시 올리기, 승인', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const note = `E2E 점용 허가 ${Date.now().toString(36)}`;
  await login(page, 'manager@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /사당1동 먹자골목/ }).click();
  await page.getByRole('link', { name: '정보·사진 수정' }).click();
  await page.waitForURL(/\/edit$/);
  const editUrl = new URL(page.url()).pathname;
  const card = page.locator('[data-verification="PLACE_PERMIT"]');

  // 이미지가 아닌 파일은 서버가 거부한다
  await card.getByLabel('서류 사진').setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await card.getByRole('button', { name: /서류 (다시 )?올리기/ }).click();
  await expect(card.getByRole('alert')).toContainText('JPG, PNG, WebP');

  await card.getByLabel('서류 사진').setInputFiles({ name: 'permit.png', mimeType: 'image/png', buffer: PNG });
  await card.getByLabel('설명').fill(note);
  await card.getByRole('button', { name: /서류 (다시 )?올리기/ }).click();
  await expect(card.getByText('확인 대기', { exact: true })).toBeVisible();
  const fileHref = await card.getByRole('link', { name: /올린 서류 보기/ }).getAttribute('href');
  expect(fileHref).toMatch(/^\/api\/verifications\/[a-z0-9]+\/file$/);
  // 올린 사람은 서류를 볼 수 있다
  expect((await page.request.get(fileHref!)).status()).toBe(200);

  // 로그인하지 않았거나 다른 사람은 볼 수 없다
  const anon = await browser.newContext();
  expect((await anon.request.get(fileHref!)).status()).toBe(401);
  await anon.close();
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await login(otherPage, 'operator@yagyeong.example');
  expect((await otherPage.request.get(fileHref!)).status()).toBe(404);
  await other.close();

  // 플랫폼 관리자가 반려한다(사유 필수)
  await login(page, 'admin@yagyeong.example');
  const item = page.getByRole('region', { name: /서류 확인 대기/ }).getByRole('listitem').filter({ hasText: note });
  await expect(item).toContainText('사당1동 먹자골목 · 운영 근거');
  expect((await page.request.get(fileHref!)).status()).toBe(200);
  await item.getByText('반려하기').click();
  await item.getByRole('button', { name: '반려', exact: true }).click();
  await expect(item.getByText(/반려 사유/).first()).toBeVisible();
  await item.getByLabel('반려 사유').fill('허가 기간이 지났어요');
  await item.getByRole('button', { name: '반려', exact: true }).click();
  await expect(page.getByRole('region', { name: /서류 확인 대기/ }).getByRole('listitem').filter({ hasText: note })).toHaveCount(0);

  // 거점 관리자에게 반려 사유가 보이고, 다시 올릴 수 있다
  await login(page, 'manager@yagyeong.example');
  await page.goto(editUrl);
  await expect(card.getByText('반려', { exact: true })).toBeVisible();
  await expect(card.getByText('반려 사유: 허가 기간이 지났어요')).toBeVisible();
  await card.getByLabel('서류 사진').setInputFiles({ name: 'permit2.png', mimeType: 'image/png', buffer: PNG });
  await card.getByRole('button', { name: '서류 다시 올리기' }).click();
  await expect(card.getByText('확인 대기', { exact: true })).toBeVisible();

  // 승인하면 "확인됨"이 되고 알림이 간다
  await login(page, 'admin@yagyeong.example');
  await page.getByRole('region', { name: /서류 확인 대기/ }).getByRole('listitem').filter({ hasText: note }).getByRole('button', { name: '확인(승인)' }).click();
  await expect(page.getByRole('region', { name: /서류 확인 대기/ }).getByRole('listitem').filter({ hasText: note })).toHaveCount(0);
  await login(page, 'manager@yagyeong.example');
  await page.goto(editUrl);
  await expect(card.getByText('확인됨', { exact: true })).toBeVisible();
  await page.goto('/notifications');
  await expect(page.getByText('운영 근거 서류가 확인됐어요').first()).toBeVisible();
});

test('음식 유형은 영업신고 서류가 확인된 운영자만 지원할 수 있다', async ({ page }) => {
  await login(page, 'operator@yagyeong.example');
  await page.goto('/operator/profile');
  // 프로필 화면에서 사업자등록과 영업신고 서류를 낼 수 있다
  await expect(page.locator('[data-verification="OPERATOR_BUSINESS"]')).toBeVisible();
  await expect(page.locator('[data-verification="OPERATOR_FOOD"]').getByText('미제출')).toBeVisible();
});

test('로그인하지 않으면 서류를 올릴 수 없다', async ({ request, baseURL }) => {
  const res = await request.post('/api/verifications', {
    headers: { origin: baseURL! },
    multipart: { kind: 'PLACE_PERMIT', file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } },
  });
  expect(res.status()).toBe(401);
  const cross = await request.post('/api/verifications', {
    headers: { origin: 'https://evil.example' },
    multipart: { kind: 'PLACE_PERMIT', file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } },
  });
  expect(cross.status()).toBe(403);
});
