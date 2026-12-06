import { expect, test, type Page } from '@playwright/test';

// 화면 언어(한국어·English·日本語). 주소는 그대로 두고 bamjari_lang 쿠키로만 바뀐다.
// 번역 범위는 시민 화면(첫 화면, 콘텐츠 상세, 찜, 방문 확인, 밤 도장판)과 공통 영역(상단 바, 탭 바, 하단 고지)이다.

const HANGUL = /[가-힣]/;

/** 하단 고지의 언어 버튼을 누르고, <html lang>이 바뀔 때까지 기다린다. */
async function switchTo(page: Page, name: '한국어' | 'English' | '日本語', lang: 'ko' | 'en' | 'ja') {
  const button = page.getByRole('contentinfo').getByRole('button', { name, exact: true });
  await expect(button).toHaveAttribute('lang', lang);
  await button.click();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(button).toHaveAttribute('aria-current', 'true');
}

/** 탭 바의 라벨과 주어진 제목들에 한글 문구가 남아 있지 않은지 본다. */
async function expectNoKorean(page: Page, headings: ReturnType<Page['getByRole']>) {
  const tabs = await page.locator('nav.bottom-nav').getByRole('link').allInnerTexts();
  expect(tabs).toHaveLength(5);
  for (const text of tabs) expect(text, `탭 바: ${text}`).not.toMatch(HANGUL);
  const titles = await headings.allInnerTexts();
  expect(titles.length).toBeGreaterThan(0);
  for (const text of titles) expect(text, `제목: ${text}`).not.toMatch(HANGUL);
}

// 첫 화면 제목은 지금의 상태에 따라 세 문장 중 하나다(진행 중 / 곧 시작 / 조용함)
const HEAD = {
  ko: /불이 켜졌어요|부터 열려요|아직 조용해요/,
  en: /lit up right now|tonight$|still quiet tonight/,
  ja: /明かりがついています|から開きます|まだ静かです/,
};

test('쿠키가 없으면 한국어이고, 하단 고지에서 언어를 바꾸면 새로 고쳐도 유지된다', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.getByRole('heading', { level: 1, name: HEAD.ko })).toBeVisible();
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('button', { name: '한국어', exact: true })).toHaveAttribute('aria-current', 'true');
  await expect(footer.getByRole('button', { name: 'English', exact: true })).not.toHaveAttribute('aria-current');

  // 영어
  await switchTo(page, 'English', 'en');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: HEAD.en })).toBeVisible();
  const tabsEn = page.getByRole('navigation', { name: 'Main menu' });
  for (const label of ['Tonight', 'Find spots', 'Scores', 'Saved', 'My activity']) {
    await expect(tabsEn.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await expect(footer.getByText('Not an official Seoul city service.')).toBeVisible();
  await expect(page.getByRole('region', { name: /Quick guide/ })).toContainText("Hi, I'm Yachi!");
  await expect(page.getByRole('heading', { level: 2, name: "Tonight's events" })).toBeVisible();

  // 일본어
  await switchTo(page, '日本語', 'ja');
  await expect(page.getByRole('heading', { level: 1, name: HEAD.ja })).toBeVisible();
  const tabsJa = page.getByRole('navigation', { name: 'メインメニュー' });
  for (const label of ['今夜', '場所探し', '立地スコア', 'お気に入り', 'マイページ']) {
    await expect(tabsJa.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await expect(footer.getByText('ソウル市の公式サービスではありません。')).toBeVisible();

  // 새로 고쳐도 유지된다(쿠키: 1년, 경로 /, SameSite=Lax)
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page.getByRole('heading', { level: 1, name: HEAD.ja })).toBeVisible();
  await expect(page.getByRole('contentinfo').getByRole('button', { name: '日本語', exact: true })).toHaveAttribute('aria-current', 'true');
  const saved = (await context.cookies()).find((c) => c.name === 'bamjari_lang');
  expect(saved).toMatchObject({ value: 'ja', path: '/', sameSite: 'Lax' });
  expect(saved!.expires - Date.now() / 1000).toBeGreaterThan(360 * 86400);

  // 다시 한국어로: 글자가 예전 그대로다.
  await switchTo(page, '한국어', 'ko');
  await expect(page.getByRole('heading', { level: 1, name: HEAD.ko })).toBeVisible();
  await expect(page.getByText('서울시 공식 서비스가 아니며')).toBeVisible();
  for (const label of ['오늘 밤', '자리 찾기', '입지 점수', '찜', '내 활동']) {
    await expect(page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: label, exact: true })).toBeVisible();
  }
});

test('영어에서 밤 도장판과 콘텐츠 상세의 탭 바·제목에 한국어 문구가 남지 않는다', async ({ page }) => {
  await page.goto('/');
  await switchTo(page, 'English', 'en');
  await page.getByRole('region', { name: /Quick guide/ }).getByRole('button', { name: 'Skip' }).click();

  // 밤 도장판: 제목에 이용자가 쓴 글이 없으므로 모든 제목을 본다.
  await page.goto('/stamps');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1, name: 'Night stamp board' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Districts I've lit up/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /This week's brightest districts/ })).toBeVisible();
  await expect(page.getByText('No stamps yet tonight.')).toBeVisible();
  await expectNoKorean(page, page.getByRole('heading'));

  // 콘텐츠 상세: 큰 제목(h1)은 셀러가 쓴 콘텐츠 이름이라 옮기지 않는다. 구역 제목(h2)과 탭 바를 본다.
  await page.goto('/');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.getByRole('article').first().getByRole('link').first().click();
  await page.waitForURL(/\/events\//);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  for (const name of ['About', 'Location', 'Good to know']) {
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Tonight', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
  await expect(page.getByText('Not an official Seoul city service.')).toBeVisible();
  await expectNoKorean(page, page.getByRole('heading', { level: 2 }));

  // 한국어로 되돌린다.
  await switchTo(page, '한국어', 'ko');
  await expect(page.getByRole('heading', { level: 2, name: '소개', exact: true })).toBeVisible();
});

test('모르는 쿠키 값이면 한국어로 보여 준다', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'bamjari_lang', value: 'fr', url: baseURL! }]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.getByRole('heading', { level: 1, name: HEAD.ko })).toBeVisible();
  await expect(page.getByText('서울시 공식 서비스가 아니며')).toBeVisible();
});
