// 수집기 진입점.
//   tsx src/collector/main.ts              주기 실행 (docker compose의 collector 서비스)
//   tsx src/collector/main.ts --once       분기·실시간·점수를 한 번 수집하고 종료
//   tsx src/collector/main.ts --bootstrap  DB가 비어 있으면 샘플 스냅샷만 적재하고 종료 (API 호출 없음)
//   tsx src/collector/main.ts --scores     저장된 데이터로 점수만 다시 계산하고 종료
//   tsx src/collector/main.ts --outside    서울의 다른 밤(문화행사·야경명소)만 한 번 수집하고 종료
import { loadEnvFile } from 'node:process';
try {
  loadEnvFile('.env');
} catch {}

const MINUTE = 60_000;

async function main() {
  const { prisma } = await import('../lib/db');
  const { env } = await import('../lib/env');
  const { bootstrapFromSamples, collectorLog: log, runLivingPop, runOutside, runQuarterly, runRealtime, runScores } = await import('../lib/collector/run');
  const { syncSlotStatuses } = await import('../lib/services/slots');
  const { runOpsAlerts } = await import('../lib/services/run-safety');
  const { ensureDemoBusiness, ensureDemoOutcomes, ensureDemoSafety, ensureDemoSchedule, ensureDemoShops } = await import('../lib/seed/demo');

  const args = new Set(process.argv.slice(2));

  if (args.has('--bootstrap')) {
    await bootstrapFromSamples();
    await prisma.$disconnect();
    return;
  }

  if (args.has('--outside')) {
    await runOutside();
    await prisma.$disconnect();
    return;
  }

  if (args.has('--living-pop')) {
    await runLivingPop();
    await prisma.$disconnect();
    return;
  }

  if (args.has('--scores')) {
    await runScores();
    await prisma.$disconnect();
    return;
  }

  log(env.hasSeoulKey ? '실제 OpenAPI 수집 모드' : '인증키 없음: 샘플 스냅샷 모드');

  if (args.has('--once')) {
    await runQuarterly();
    await runRealtime();
    await runScores();
    await runOutside();
    await runLivingPop();
    await syncSlotStatuses();
    await prisma.$disconnect();
    return;
  }

  let stopping = false;
  const stop = () => {
    stopping = true;
    log('종료 신호 수신');
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);

  let lastRealtime = 0;
  let lastQuarterly = 0;
  let lastScores = 0;
  let lastHourly = 0;
  let lastOutside = 0;

  // 슬롯 상태 자동 전이는 수집과 별개로 1분마다 돈다. 수집이 API 장애로 오래 걸려도 영향을 받지 않는다.
  let syncing = false;
  const syncSlots = async () => {
    if (syncing || stopping) return;
    syncing = true;
    try {
      const s = await syncSlotStatuses();
      if (s.closed || s.completed) log(`슬롯 상태 자동 전이: 모집 마감 ${s.closed}, 운영완료 ${s.completed}`);
      // 운영 안전장치 알림: 날씨 경고, 참석 확인 요청, 참석 확인 누락
      const o = await runOpsAlerts();
      if (o.weather || o.reconfirm || o.missing) log(`운영 알림: 날씨 경고 ${o.weather}, 참석 확인 요청 ${o.reconfirm}, 참석 확인 누락 ${o.missing}`);
    } catch (e) {
      log(`슬롯 상태 전이 오류: ${(e as Error).message}`);
    } finally {
      syncing = false;
    }
  };
  await syncSlots();
  const syncTimer = setInterval(syncSlots, MINUTE);

  while (!stopping) {
    const now = Date.now();
    try {
      if (now - lastQuarterly >= 24 * 60 * MINUTE) {
        lastQuarterly = now;
        await runQuarterly();
      }
      if (now - lastRealtime >= env.realtimeIntervalMin * MINUTE) {
        lastRealtime = now;
        await runRealtime();
        // 실시간 누적 보정은 천천히 변하므로 6시간마다 다시 계산한다.
        if (now - lastScores >= 6 * 60 * MINUTE) {
          lastScores = now;
          await runScores();
        }
      }
      // 문화행사·야경명소는 하루 한 번 갱신되므로 6시간마다 받는다
      if (now - lastOutside >= 6 * 60 * MINUTE) {
        lastOutside = now;
        await runOutside();
        // 생활인구는 하루 한 번, 닷새쯤 늦게 올라온다. 아직 받지 않은 날짜만 받는다
        await runLivingPop();
      }
      if (now - lastHourly >= 60 * MINUTE) {
        lastHourly = now;
        if (env.demoRollingSchedule) {
          await ensureDemoSchedule(new Date(), log);
          await ensureDemoOutcomes(log);
          await ensureDemoBusiness(log);
          await ensureDemoSafety(log);
          await ensureDemoShops(log);
        }
        await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
      }
    } catch (e) {
      log(`주기 작업 오류: ${(e as Error).message}`);
    }
    for (let i = 0; i < 60 && !stopping; i++) await new Promise((r) => setTimeout(r, 1000));
  }
  clearInterval(syncTimer);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
