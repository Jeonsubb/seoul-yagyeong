import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// 자동 접근성 검사(axe-core): 명도 대비, 대체 텍스트, 라벨, 역할, 제목 구조 등.
// 지도 타일(외부 이미지)은 Leaflet이 그리는 영역이라 검사에서 제외하고, 같은 내용을 목록으로 제공한다.
// 반투명 유리 배경 위의 글자는 axe가 배경색을 확정하지 못해 대비를 "판단 불가"로 분류한다(위반으로 세지 않음).
// 이 부분의 대비는 따로 계산했다: 유리의 흰 기운이 62% 이상이라, 뒤로 먹색 면이 지나가는 최악의 경우에도
// 탭 바의 가장 흐린 글자(ink-700)가 4.8:1을 유지한다(src/app/globals.css의 .lg-layer .glass).

async function check(page: Page) {
  // 화면 전환 애니메이션(서서히 나타남)이 끝난 뒤에 검사한다. 도중에는 글자가 반투명이라 대비가 낮게 잡힌다.
  await page.locator('.page-enter').first().evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.leaflet-container')
    .analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(summary, summary.join('\n')).toEqual([]);
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    for (const r of ['operator', 'manager']) localStorage.setItem(`bamjari:onboarded:${r}`, '1');
  });
});

for (const [name, path] of [
  ['오늘 밤(첫 방문 안내 포함)', '/'],
  ['자리 찾기', '/slots'],
  ['입지 점수', '/score?gu=' + encodeURIComponent('동작구')],
  ['점수 상세', '/score/3120053'],
  ['서비스 안내', '/about'],
  ['로그인', '/login'],
  ['가입', '/signup'],
  ['찜', '/favorites'],
  ['밤 도장판(도장 없음)', '/stamps'],
  ['앱 가이드(맞춤 설정 포함)', '/guide'],
  ['앱 가이드(운영자)', '/guide?role=operator'],
] as const) {
  test(`접근성: ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await check(page);
  });
}

test('접근성: 콘텐츠 상세와 슬롯 상세', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await page.getByRole('button', { name: '목록' }).click();
  await page.getByRole('article').first().getByRole('link').first().click();
  await page.waitForURL(/\/events\//);
  await page.waitForLoadState('networkidle');
  await check(page);

  await page.goto('/slots');
  await page.getByRole('article').first().getByRole('link').first().click();
  await page.waitForURL(/\/slots\//);
  await check(page);
});

test('접근성: 거점 관리자 화면(슬롯 등록, 심사, 리포트)', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('이메일').fill('manager2@yagyeong.example');
  await page.getByLabel('비밀번호').fill('yagyeong1234');
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL(/\/manage$/);
  await check(page);

  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /건대 맛의거리/ }).click();
  await page.getByRole('link', { name: '슬롯 올리기' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '슬롯 올리기' })).toBeVisible();
  await check(page);

  await page.goBack();
  await page.getByRole('link', { name: '효과 리포트' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '효과 리포트' })).toBeVisible();
  await check(page);

  await page.goto('/manage');
  const review = page.getByRole('region', { name: '지금 할 일' }).getByRole('link', { name: /심사/ }).first();
  if (await review.count()) {
    await review.click();
    await page.waitForURL(/\/manage\/slots\//);
    await check(page);
  }

  // 확정 슬롯의 방문 확인 QR과, 시민이 여는 방문 확인 화면
  await page.goto('/manage');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /건대 맛의거리/ }).click();
  await page.getByRole('region', { name: /^확정/ }).getByRole('link').first().click();
  await page.waitForURL(/\/manage\/slots\//);
  await expect(page.getByRole('img', { name: '방문 확인 QR 코드' })).toBeVisible();
  await check(page);
  const href = await page.getByTestId('checkin-url').getAttribute('href');
  await page.goto(new URL(href!).pathname);
  await expect(page.getByRole('button', { name: '다녀왔어요' })).toBeVisible();
  await check(page);

  // 방문 확인 뒤의 밤 도장판(도장, 지나온 길, 다음 갈 곳, 동네 순위)
  await page.getByRole('button', { name: '다녀왔어요' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '확인' }).click();
  await page.waitForURL(/\/stamps\?from=/);
  await expect(page.getByRole('heading', { name: '오늘 밤 지나온 길' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await check(page);
});

test('키보드만으로 본문 건너뛰기와 로그인이 된다', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByLabel('이메일')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '본문으로 건너뛰기' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  // 건너뛰기는 주소를 바꾸지 않고 초점만 옮긴다
  await expect(page).toHaveURL(/\/login$/);

  // 체험 버튼들을 지나 이메일 입력 칸까지 Tab으로 이동해 입력한다
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    if (await page.getByLabel('이메일').evaluate((el) => el === document.activeElement)) break;
  }
  await expect(page.getByLabel('이메일')).toBeFocused();
  await page.keyboard.type('operator3@yagyeong.example');
  await page.keyboard.press('Tab');
  await page.keyboard.type('yagyeong1234');
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/operator$/);
});

test('동작 줄이기 설정에서는 야치 애니메이션이 멈춘다', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  const anim = await page.locator('.pamini .pamini-figure').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('none');
  await ctx.close();
});
