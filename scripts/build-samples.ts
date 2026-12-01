// 실제 OpenAPI를 호출해 data/samples의 샘플 스냅샷을 다시 만든다.
// 사용: SEOUL_OPENAPI_KEY=... npm run collect:samples
import { loadEnvFile } from 'node:process';
try {
  loadEnvFile('.env');
} catch {}

import { fetchQuarterlyLive, fetchRealtimeLive, findLatestQuarter, writeSamples } from '../src/lib/collector/dataset';
import { createSeoulClient } from '../src/lib/seoul/client';

async function main() {
  const key = (process.env.SEOUL_OPENAPI_KEY || '').trim();
  if (!key) throw new Error('SEOUL_OPENAPI_KEY가 필요합니다.');
  const log = (m: string) => console.log(`[samples] ${m}`);
  const client = createSeoulClient({ key, minIntervalMs: 250, onLog: log });
  const quarter = await findLatestQuarter(client);
  if (!quarter) throw new Error('분기 데이터를 찾지 못했습니다.');
  log(`최신 분기: ${quarter}`);
  const q = await fetchQuarterlyLive(client, quarter, log);
  const rt = await fetchRealtimeLive(client, log);
  log(`실시간 ${rt.snapshots.length}곳 성공, 실패 ${rt.failed.length}곳 ${rt.failed.join(',')}`);
  writeSamples(q, rt);
  log(`완료. 호출 수: ${client.stats().callsToday}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
