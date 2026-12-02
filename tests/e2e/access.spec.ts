import { expect, test } from '@playwright/test';

const PASSWORD = 'yagyeong1234';

test('로그인하지 않으면 역할 화면에서 로그인으로 보낸다', async ({ page }) => {
  for (const path of ['/manage', '/operator', '/admin', '/notifications']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
  }
});

test('운영자는 거점 관리·플랫폼 관리 화면에 들어갈 수 없다', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('이메일').fill('operator2@yagyeong.example');
  await page.getByLabel('비밀번호').fill(PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL(/\/operator$/);
  for (const path of ['/manage', '/admin']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/forbidden$/);
    await expect(page.getByRole('alert').first()).toContainText('들어올 수 없는 곳');
  }
});

test('틀린 비밀번호로는 로그인되지 않는다', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('이메일').fill('admin@yagyeong.example');
  await page.getByLabel('비밀번호').fill('wrong-password-1');
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '이메일 또는 비밀번호가 맞지 않아요.' })).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('시민 화면: 첫 방문 안내, 점수 지도, 공통 고지', async ({ page }) => {
  await page.goto('/');
  // 첫 방문 안내는 3단계 이내
  const guide = page.getByRole('region', { name: /사용법 안내/ });
  await expect(guide).toBeVisible();
  await guide.getByRole('button', { name: '다음' }).click();
  await guide.getByRole('button', { name: '다음' }).click();
  await guide.getByRole('button', { name: '시작하기' }).click();
  await expect(guide).toBeHidden();
  await page.reload();
  await expect(page.getByRole('region', { name: /사용법 안내/ })).toHaveCount(0);

  await page.goto('/score?gu=' + encodeURIComponent('광진구'));
  await expect(page.getByRole('heading', { level: 1, name: '야간 입지 점수' })).toBeVisible();
  await expect(page.getByText('데이터 기준')).toBeVisible();
  await expect(page.getByText('출처: 서울 열린데이터광장')).toBeVisible();
  await page.getByRole('listitem').filter({ hasText: '광진구' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: '왜 이 점수인가요' })).toBeVisible();
  await expect(page.getByRole('meter')).toHaveCount(3);
  await expect(page.getByText('서울시 공식 서비스가 아니며')).toBeVisible();
});
