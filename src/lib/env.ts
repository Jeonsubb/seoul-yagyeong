// 환경변수 해석. 서버 전용 모듈이다(클라이언트 컴포넌트에서 import하지 않는다).

function bool(v: string | undefined, def: boolean): boolean {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

function int(v: string | undefined, def: number): number {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : def;
}

export const env = {
  get appUrl() {
    return (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  },
  get cookieSecure() {
    return this.appUrl.startsWith('https://');
  },
  get sessionSecret() {
    return process.env.SESSION_SECRET || 'dev-only-secret';
  },
  get seoulKey() {
    return (process.env.SEOUL_OPENAPI_KEY || '').trim();
  },
  get hasSeoulKey() {
    return this.seoulKey.length > 0;
  },
  get seoulMinIntervalMs() {
    return Math.max(100, int(process.env.SEOUL_API_MIN_INTERVAL_MS, 300));
  },
  get seoulDailyBudget() {
    return int(process.env.SEOUL_API_DAILY_BUDGET, 12000);
  },
  get realtimeIntervalMin() {
    return Math.max(10, int(process.env.REALTIME_INTERVAL_MIN, 30));
  },
  get featurePrivateSpaces() {
    return bool(process.env.FEATURE_PRIVATE_SPACES, false);
  },
  get featureFoodContent() {
    // 음식 유형. 켜져 있어도 조리 설비와 영업신고가 확인된 거점(Place.kitchenReady)에서만 열 수 있다.
    return bool(process.env.FEATURE_FOOD_CONTENT, true);
  },
  get seedOnStart() {
    return bool(process.env.SEED_ON_START, true);
  },
  get demoRollingSchedule() {
    return bool(process.env.DEMO_ROLLING_SCHEDULE, true);
  },
  get uploadDir() {
    return process.env.UPLOAD_DIR || './uploads';
  },
  get uploadMaxBytes() {
    return Math.max(1, int(process.env.UPLOAD_MAX_MB, 5)) * 1024 * 1024;
  },
};
