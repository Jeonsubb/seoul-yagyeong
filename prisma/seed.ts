// 예시 데이터 시드.
//   npm run db:seed              항상 실행 (이미 있는 것은 건너뜀)
//   tsx prisma/seed.ts --if-empty  사용자 테이블이 비어 있을 때만 실행 (컨테이너 시작 시)
import { loadEnvFile } from 'node:process';
try {
  loadEnvFile('.env');
} catch {}

async function main() {
  const { prisma } = await import('../src/lib/db');
  const { DEMO_ACCOUNTS, DEMO_PASSWORD, ensureDemoBusiness, ensureDemoOutcomes, ensureDemoSafety, ensureDemoSchedule, ensureDemoShops, seedAbuseReport, seedBase, seedDemoTimeseries, seedReviewingSlots } = await import(
    '../src/lib/seed/demo'
  );
  const log = (m: string) => console.log(`[seed] ${m}`);
  const ifEmpty = process.argv.includes('--if-empty');
  if (ifEmpty && (await prisma.user.count()) > 0) {
    log('이미 데이터가 있어 건너뜁니다.');
    await prisma.$disconnect();
    return;
  }
  const now = new Date();
  await seedBase(log);
  await ensureDemoSchedule(now, log);
  await ensureDemoOutcomes(log);
  await seedReviewingSlots(now);
  await seedAbuseReport();
  await seedDemoTimeseries(now, log);
  // 지원서와 슬롯이 다 만들어진 뒤에 수익 배분·추천 연령대·조리 설비 예시를 채운다
  await ensureDemoBusiness(log);
  await ensureDemoSafety(log);
  await ensureDemoShops(log);
  log('역할별 데모 계정 (비밀번호는 모두 같음):');
  for (const a of DEMO_ACCOUNTS.filter((x) => !/operator[3-6]/.test(x.email))) log(`  ${a.role.padEnd(14)} ${a.email}`);
  log(`  비밀번호: ${DEMO_PASSWORD}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
