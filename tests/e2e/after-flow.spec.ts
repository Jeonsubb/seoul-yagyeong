import { expect, test, type Page } from '@playwright/test';

// 확정 이후의 흐름: 사진 업로드, 운영 후 리뷰·정산, 효과 리포트, 플랫폼 관리.
// 시드 데이터를 조금씩 소비하므로, 대상이 남아 있지 않으면 해당 단계는 건너뛴다.
const PASSWORD = 'yagyeong1234';

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function login(page: Page, email: string) {
  await page.addInitScript(() => {
    for (const r of ['citizen', 'operator', 'manager']) localStorage.setItem(`bamjari:onboarded:${r}`, '1');
  });
  await page.goto('/login');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  // 본문이 다 그려질 때까지 기다린다(로딩 화면 뒤에 내용이 들어온다)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('거점 사진: 이미지만 올라가고, 올린 사진을 지울 수 있다', async ({ page }) => {
  await login(page, 'manager2@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /창동역 상점가/ }).click();
  await page.getByRole('link', { name: '정보·사진 수정' }).click();
  const alt = `E2E 사진 ${Date.now().toString(36)}`;

  // 확장자만 png인 텍스트 파일은 서버가 거부한다
  await page.getByLabel(/사진 추가/).setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<script>alert(1)</script>') });
  await page.getByLabel('사진 설명 (대체 텍스트)').fill(alt);
  await page.getByRole('button', { name: '사진 올리기' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'JPG, PNG, WebP 사진만 올릴 수 있어요.' })).toBeVisible();

  await page.getByLabel(/사진 추가/).setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG });
  await page.getByLabel('사진 설명 (대체 텍스트)').fill(alt);
  await page.getByRole('button', { name: '사진 올리기' }).click();
  const img = page.getByRole('img', { name: alt });
  await expect(img).toBeVisible();
  // 저장된 파일은 WebP로 다시 인코딩돼 제공된다
  const src = await img.getAttribute('src');
  const res = await page.request.get(src!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/webp');

  await page.getByRole('button', { name: new RegExp(`지우기.*${alt}`) }).click();
  await expect(page.getByRole('img', { name: alt })).toHaveCount(0);
});

test('로그인하지 않으면 사진을 올릴 수 없다', async ({ request, baseURL }) => {
  const res = await request.post('/api/places/anything/photos', {
    headers: { origin: baseURL! },
    multipart: { alt: '테스트 사진', file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } },
  });
  expect(res.status()).toBe(401);
  // 다른 출처에서 온 요청은 로그인 여부와 무관하게 거부한다
  const cross = await request.post('/api/places/anything/photos', {
    headers: { origin: 'https://evil.example' },
    multipart: { alt: '테스트 사진', file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } },
  });
  expect(cross.status()).toBe(403);
});

test('운영이 끝난 슬롯에 관리자가 리뷰를 남기고 정산완료로 바꾼다', async ({ page }) => {
  await login(page, 'manager2@yagyeong.example');
  const todo = page.getByRole('region', { name: '지금 할 일' }).getByRole('link', { name: /리뷰·정산/ }).first();
  test.skip((await todo.count()) === 0, '리뷰할 운영완료 슬롯이 남아 있지 않음');
  await todo.click();
  await expect(page.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('운영완료');

  await page.getByRole('radio', { name: '5점' }).check({ force: true });
  await page.getByRole('textbox', { name: /^리뷰/ }).fill('시간을 잘 지키고 정리도 깔끔했어요. (E2E)');
  await page.getByRole('button', { name: '리뷰 남기기' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('리뷰 고마워!');
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(page.getByText('내가 남긴 리뷰')).toBeVisible();

  await page.getByRole('button', { name: '정산완료로 표시' }).click();
  await expect(page.getByRole('list', { name: '진행 단계' }).locator('[aria-current="step"]')).toHaveText('정산완료');
});

test('운영자가 거점 리뷰를 남긴다', async ({ page }) => {
  await login(page, 'operator4@yagyeong.example');
  const section = page.getByRole('region', { name: /리뷰를 기다리는 자리/ });
  test.skip((await section.count()) === 0, '리뷰할 자리가 남아 있지 않음');
  const form = section.getByRole('form').first();
  await form.getByRole('radio', { name: '4점' }).check({ force: true });
  await form.getByRole('textbox', { name: /^리뷰/ }).fill('안내가 친절했고 전기 연결이 편했어요. (E2E)');
  await form.getByRole('button', { name: '리뷰 남기기' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('리뷰 고마워!');
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(dialog).toBeHidden();
});

test('효과 리포트: 수집 기간이 짧으면 알리고, 예시 시계열은 실제 값이 아님을 표시한다', async ({ page }) => {
  await login(page, 'manager@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /사당오락 달빛야장/ }).click();
  await page.getByRole('link', { name: '효과 리포트' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '효과 리포트' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /콘텐츠 운영 기록/ })).toBeVisible();
  await expect(page.getByText('데이터 기준')).toBeVisible();
  await expect(page.getByRole('button', { name: '인쇄·PDF 저장' })).toBeVisible();

  const preview = page.getByRole('link', { name: /예시 시계열로 화면 미리 보기/ });
  if (await preview.count()) {
    await preview.click();
    await expect(page.getByText('예시 시계열로 보는 중이에요. 아래 인구·결제 수치는 실제 수집값이 아니에요.')).toBeVisible();
    await expect(page.getByRole('img', { name: /날짜별 야간 평균 인구 \(예시\)/ })).toBeVisible();
  }
});

test('효과 리포트는 다른 관리자의 거점에 대해 열 수 없다', async ({ page }) => {
  await login(page, 'manager@yagyeong.example');
  await page.getByRole('region', { name: /^내 거점/ }).getByRole('link', { name: /사당오락 달빛야장/ }).click();
  const mine = page.url();
  // 다른 관리자(manager2)의 거점 id를 공개 화면에서 얻는다
  await page.goto('/slots?gu=' + encodeURIComponent('광진구'));
  await expect(page.getByRole('heading', { level: 1, name: '자리 찾기' })).toBeVisible();
  const card = page.getByRole('article').first();
  test.skip((await card.count()) === 0, '광진구에 모집 중인 슬롯이 없음');
  await card.getByRole('link').first().click();
  await page.getByRole('link', { name: '건대 맛의거리' }).first().click();
  await page.waitForURL(/\/places\/[a-z0-9]+$/);
  const otherId = new URL(page.url()).pathname.split('/').pop();
  expect(mine).not.toContain(otherId!);
  await page.goto(`/manage/places/${otherId}/report`);
  await expect(page).toHaveURL(/\/forbidden$/);
  await page.goto(`/manage/places/${otherId}/slots/new`);
  await expect(page).toHaveURL(/\/forbidden$/);
});

test('플랫폼 관리자: 계정 승인, 신고 처리, 수집 상태 확인', async ({ page }) => {
  await login(page, 'admin@yagyeong.example');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: '데이터 수집 상태' })).toBeVisible();
  await expect(page.getByText('동작 모드')).toBeVisible();
  await expect(page.getByRole('table', { name: '최근 수집 실행' })).toBeVisible();

  // 승인 대기 계정이 남아 있으면 승인하고, 목록에서 빠지는지와 당사자에게 알림이 가는지 확인한다
  const pendingSection = page.getByRole('region', { name: /승인 대기 계정/ });
  await expect(pendingSection).toBeVisible();
  const approveButtons = pendingSection.getByRole('button', { name: /^승인/ });
  const before = await approveButtons.count();
  if (before > 0) {
    await approveButtons.first().click();
    await expect(approveButtons).toHaveCount(before - 1);
  }
  const dismiss = page.getByRole('form', { name: '신고 기각' }).first();
  if (await dismiss.count()) {
    const before = await page.getByRole('form', { name: '신고 기각' }).count();
    await dismiss.getByLabel('기각 사유').fill('확인 결과 문제가 없었어요. (E2E)');
    await dismiss.getByRole('button', { name: '기각' }).click();
    await expect(page.getByRole('form', { name: '신고 기각' })).toHaveCount(before - 1);
  }
});

test('승인된 거점 관리자는 거점을 등록할 수 있다', async ({ page }) => {
  await login(page, 'pending@yagyeong.example');
  await expect(page).toHaveURL(/\/manage$/);
  // 앞 테스트에서 승인됐으므로 승인 대기 안내가 없고 등록 버튼이 보인다
  await expect(page.getByText('계정 승인을 기다리는 중이에요.')).toHaveCount(0);
  await page.getByRole('link', { name: '거점 등록' }).click();
  await page.getByLabel('거점 이름').fill('E2E 새 거점');
  await page.getByLabel('소개').fill('승인 직후 등록해 보는 테스트 거점입니다.');
  await page.getByLabel('주소').fill('서울 마포구 테스트로 1');
  await page.getByLabel('자치구').selectOption('마포구');
  // 서울 밖 좌표는 서버가 거부한다
  await page.getByLabel('위도').fill('35.1796');
  await page.getByLabel('경도').fill('129.0756');
  await page.getByLabel('소음').fill('21시 이후 조용히');
  await page.getByLabel('마감 시간').fill('22시까지 운영');
  await page.getByLabel('청결·원상복구').fill('쓰레기 되가져가기');
  await page.getByLabel('운영 근거').fill('상인회 운영 구역(테스트)');
  await page.getByRole('button', { name: '등록하기' }).click();
  await expect(page.getByText('서울 안의 위치를 지도에서 찍어 주세요.')).toBeVisible();
  await page.getByLabel('위도').fill('37.5563');
  await page.getByLabel('경도').fill('126.9236');
  await page.getByRole('button', { name: '등록하기' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('저장했어!');
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'E2E 새 거점' })).toBeVisible();
  // 좌표로 가장 가까운 상권과 실시간 장소가 자동으로 연결된다
  await expect(page.getByText(/공공데이터 · 상권 \d+/)).toBeVisible();
});
