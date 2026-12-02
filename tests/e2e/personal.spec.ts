import { expect, test } from '@playwright/test';

// 처음 안내(언어·연령대 고르기), 연령대 맞춤, 큰 글씨, 앱 가이드.
// 설정은 기기(localStorage)에만 저장되고 서버로 가지 않는다.

test('처음 안내에서 연령대를 고르면 또래 추천 표시와 "내 또래" 필터가 생긴다', async ({ page }) => {
  await page.goto('/');
  const intro = page.getByRole('region', { name: '처음 오셨나요? 사용법 안내' });
  await expect(intro).toBeVisible();
  // 고르기 전에는 필터가 없다
  await expect(page.getByRole('button', { name: '내 또래에 맞는 콘텐츠만 보기' })).toHaveCount(0);
  await intro.getByRole('button', { name: '20대', exact: true }).click();
  await expect(intro.getByRole('button', { name: '20대', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await intro.getByRole('button', { name: '건너뛰기' }).click();

  const filter = page.getByRole('button', { name: '내 또래에 맞는 콘텐츠만 보기' });
  await expect(filter).toContainText('20대');
  await page.getByRole('button', { name: '목록' }).click();
  const cards = page.getByRole('article');
  const before = await cards.count();
  expect(before).toBeGreaterThan(0);
  // 예시 지원서에는 유형별 추천 연령대가 들어 있어서 20대 추천 표시가 붙은 카드가 있다
  await expect(page.getByText('20대 추천').first()).toBeVisible();

  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  const after = await cards.count();
  expect(after).toBeGreaterThan(0);
  expect(after).toBeLessThanOrEqual(before);

  // 새로 고쳐도 고른 연령대가 남아 있다(기기 저장)
  await page.reload();
  await expect(page.getByRole('button', { name: '내 또래에 맞는 콘텐츠만 보기' })).toContainText('20대');
});

test('50대 이상을 고르면 큰 글씨가 켜지고, 끌 수 있다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bamjari:onboarded:citizen', '1'));
  await page.goto('/guide');
  await expect(page.getByRole('heading', { level: 1, name: '앱 가이드' })).toBeVisible();
  const prefs = page.getByRole('region', { name: '맞춤 설정' });
  await expect(page.locator('html')).not.toHaveClass(/bigtext/);
  await prefs.getByRole('button', { name: '50대 이상' }).click();
  await expect(page.locator('html')).toHaveClass(/bigtext/);
  await expect(prefs.getByRole('switch', { name: /큰 글씨/ })).toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/bigtext/);
  // 저장된 설정이 화면에 반영된 뒤에 끈다
  const sw = page.getByRole('region', { name: '맞춤 설정' }).getByRole('switch', { name: /큰 글씨/ });
  await expect(sw).toBeChecked();
  await sw.uncheck();
  await expect(page.locator('html')).not.toHaveClass(/bigtext/);
});

test('앱 가이드: 역할별 안내를 보고, 처음 안내를 다시 볼 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    // 이 테스트 안에서 "다시 보기"로 지운 뒤에는 다시 넣지 않도록 한 번만 넣는다
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('bamjari:onboarded:citizen', '1');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/');
  await expect(page.getByRole('region', { name: '처음 오셨나요? 사용법 안내' })).toHaveCount(0);
  await page.getByRole('contentinfo').getByRole('link', { name: '앱 가이드' }).click();
  await expect(page.getByText('현장 QR 찍기')).toBeVisible();

  await page.getByRole('navigation', { name: '역할' }).getByRole('link', { name: '운영자' }).click();
  await expect(page.getByText('매출 신고와 리뷰')).toBeVisible();
  await expect(page.getByText(/매출이 없으면 내지 않아요/)).toBeVisible();
  await page.getByRole('navigation', { name: '역할' }).getByRole('link', { name: '거점 관리자' }).click();
  await expect(page.getByText('QR 붙이기')).toBeVisible();

  await page.getByRole('navigation', { name: '역할' }).getByRole('link', { name: '시민' }).click();
  await page.getByRole('button', { name: '처음 안내 다시 보기' }).click();
  await page.waitForURL((u) => u.pathname === '/');
  await expect(page.getByRole('region', { name: '처음 오셨나요? 사용법 안내' })).toBeVisible();
});

test('처음 안내에서 언어를 바꾸면 안내가 그 언어로 이어진다', async ({ page }) => {
  await page.goto('/');
  const intro = page.getByRole('region', { name: '처음 오셨나요? 사용법 안내' });
  await intro.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // 안내는 닫히지 않고 영어로 바뀐다
  await expect(page.getByRole('button', { name: 'Teens' })).toBeVisible();
  await page.getByRole('button', { name: '한국어' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.getByRole('region', { name: '처음 오셨나요? 사용법 안내' })).toBeVisible();
});
