import { defineConfig, devices } from '@playwright/test';

// 핵심 흐름 E2E. 실행 중인 앱(시드 포함)을 대상으로 한다.
//   1) docker compose up  또는  npm run db:up && npm run db:migrate && npm run db:seed && npm run build && npm start
//   2) npm run test:e2e   (다른 주소면 E2E_BASE_URL=http://... 지정)
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'mobile-chromium', use: { ...devices['Pixel 7'] } }],
});
