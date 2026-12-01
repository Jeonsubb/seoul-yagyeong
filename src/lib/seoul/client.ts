// 서울 열린데이터광장 OpenAPI 클라이언트.
// - 호출 간 최소 간격(throttle)과 하루 호출 상한(자체 제한)을 지킨다.
// - 네트워크 오류·시간 초과·서버 오류(ERROR-500 등)는 지수 백오프로 재시도한다.
// - 인증키는 로그·오류 메시지에 남기지 않는다.

import { kstDateStr } from '../time';

export const SEOUL_API_BASE = 'http://openapi.seoul.go.kr:8088';
/** 공식 명세: 한 번에 최대 1,000건 (ERROR-336) */
export const MAX_ROWS_PER_CALL = 1000;

export type SeoulService = 'TbgisTrdarRelm' | 'VwsmTrdarFlpopQq' | 'VwsmTrdarSelngQq' | 'VwsmTrdarStorQq';

export class SeoulApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'SeoulApiError';
  }
}

export interface SeoulClientOptions {
  key: string;
  minIntervalMs?: number;
  dailyBudget?: number;
  maxRetries?: number;
  timeoutMs?: number;
  baseBackoffMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onLog?: (msg: string) => void;
}

const RETRYABLE_CODES = new Set(['ERROR-500', 'ERROR-600', 'ERROR-601', 'NETWORK', 'TIMEOUT', 'HTTP', 'PARSE']);

interface ResultInfo {
  code: string;
  message: string;
}

/** 응답 형태가 서비스마다 조금씩 달라서 결과 코드를 여러 위치에서 찾는다. */
export function extractResult(json: unknown): ResultInfo | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  // 1) 실시간 오류: {"RESULT.CODE": "...", "RESULT.MESSAGE": "..."}
  if (typeof o['RESULT.CODE'] === 'string') return { code: o['RESULT.CODE'], message: String(o['RESULT.MESSAGE'] ?? '') };
  // 2) {"RESULT": {...}} (일반 오류, citydata 정상)
  const r = o.RESULT as Record<string, unknown> | undefined;
  if (r && typeof r === 'object') {
    const code = r.CODE ?? r['RESULT.CODE'] ?? r.resultCode;
    const msg = r.MESSAGE ?? r['RESULT.MESSAGE'] ?? r.resultMsg;
    if (typeof code === 'string') return { code, message: String(msg ?? '') };
  }
  // 3) {"서비스명": {"RESULT": {...}}}
  for (const v of Object.values(o)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const inner = (v as Record<string, unknown>).RESULT as Record<string, unknown> | undefined;
      if (inner && typeof inner.CODE === 'string') return { code: inner.CODE, message: String(inner.MESSAGE ?? '') };
    }
  }
  return null;
}

export function createSeoulClient(opts: SeoulClientOptions) {
  const {
    key,
    minIntervalMs = 300,
    dailyBudget = 12000,
    maxRetries = 3,
    timeoutMs = 25000,
    baseBackoffMs = 1000,
    fetchImpl = fetch,
    sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
    now = () => Date.now(),
    onLog = () => {},
  } = opts;

  if (!key) throw new Error('SEOUL_OPENAPI_KEY가 없습니다.');

  let lastCallAt = 0;
  let budgetDay = '';
  let callsToday = 0;
  let chain: Promise<unknown> = Promise.resolve();

  /** 모든 호출을 한 줄로 세워 최소 간격을 보장한다. */
  function schedule<T>(fn: () => Promise<T>): Promise<T> {
    const run = chain.then(async () => {
      const today = kstDateStr(new Date(now()));
      if (today !== budgetDay) {
        budgetDay = today;
        callsToday = 0;
      }
      if (callsToday >= dailyBudget) {
        throw new SeoulApiError(`하루 호출 상한(${dailyBudget}회)에 도달했습니다.`, 'BUDGET', false);
      }
      const wait = lastCallAt + minIntervalMs - now();
      if (wait > 0) await sleep(wait);
      lastCallAt = now();
      callsToday += 1;
      return fn();
    });
    chain = run.catch(() => undefined);
    return run;
  }

  async function callOnce(path: string): Promise<unknown> {
    const url = `${SEOUL_API_BASE}/${key}/json/${path}`;
    let res: Response;
    try {
      res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' } as RequestInit);
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === 'TimeoutError' || name === 'AbortError') throw new SeoulApiError('응답 시간 초과', 'TIMEOUT', true);
      throw new SeoulApiError('네트워크 오류', 'NETWORK', true);
    }
    if (!res.ok) throw new SeoulApiError(`HTTP ${res.status}`, 'HTTP', res.status >= 500 || res.status === 429);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new SeoulApiError('JSON 해석 실패', 'PARSE', true);
    }
    const result = extractResult(json);
    if (result && result.code !== 'INFO-000' && result.code !== 'INFO-200') {
      throw new SeoulApiError(`${result.code} ${result.message}`.trim(), result.code, RETRYABLE_CODES.has(result.code));
    }
    return json;
  }

  /** path 예: "VwsmTrdarFlpopQq/1/1000/20262", "citydata/1/5/POI009" */
  async function request(path: string): Promise<unknown> {
    let attempt = 0;
    for (;;) {
      try {
        return await schedule(() => callOnce(path));
      } catch (e) {
        const err = e instanceof SeoulApiError ? e : new SeoulApiError(String(e), 'UNKNOWN', false);
        attempt += 1;
        if (!err.retryable || attempt > maxRetries) throw err;
        const backoff = baseBackoffMs * 2 ** (attempt - 1) * (0.75 + Math.random() * 0.5);
        onLog(`재시도 ${attempt}/${maxRetries} (${err.code}) ${path.split('/')[0]} … ${Math.round(backoff)}ms 대기`);
        await sleep(backoff);
      }
    }
  }

  /** 분기·상권 단위 서비스의 전체 행을 1,000건씩 나눠 받는다. */
  async function fetchAllRows(
    service: SeoulService,
    quarter?: string,
    onProgress?: (got: number, total: number) => void,
  ): Promise<{ rows: Record<string, unknown>[]; total: number }> {
    const rows: Record<string, unknown>[] = [];
    let total = Infinity;
    for (let start = 1; start <= total; start += MAX_ROWS_PER_CALL) {
      const end = start + MAX_ROWS_PER_CALL - 1;
      const json = (await request(`${service}/${start}/${end}/${quarter ?? ''}`)) as Record<string, any>;
      const body = json[service];
      if (!body) {
        // INFO-200: 해당하는 데이터가 없음
        total = rows.length;
        break;
      }
      total = Number(body.list_total_count) || 0;
      const page = Array.isArray(body.row) ? body.row : [];
      rows.push(...page);
      onProgress?.(rows.length, total);
      if (page.length === 0) break;
    }
    return { rows, total: Number.isFinite(total) ? total : rows.length };
  }

  /** 해당 분기에 데이터가 있는지 1건만 요청해 확인한다. */
  async function quarterExists(service: SeoulService, quarter: string): Promise<boolean> {
    const json = (await request(`${service}/1/1/${quarter}`)) as Record<string, any>;
    return Boolean(json[service]?.row?.length);
  }

  /** 실시간 도시데이터. 공식 명세상 한 번에 1개 장소만 호출할 수 있다. */
  async function fetchCityData(areaCd: string): Promise<Record<string, any>> {
    const json = (await request(`citydata/1/5/${encodeURIComponent(areaCd)}`)) as Record<string, any>;
    if (!json.CITYDATA) throw new SeoulApiError('CITYDATA 없음', 'EMPTY', false);
    return json.CITYDATA;
  }

  return { request, fetchAllRows, quarterExists, fetchCityData, stats: () => ({ callsToday, budgetDay }) };
}

export type SeoulClient = ReturnType<typeof createSeoulClient>;
