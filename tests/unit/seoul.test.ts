import { describe, expect, it } from 'vitest';
import { epsg5181ToWgs84, haversineM, isInSeoulBounds, nearest } from '@/lib/geo';
import { fetchRealtimeLive, REALTIME_MAX_CONSECUTIVE_FAILS } from '@/lib/collector/dataset';
import { createSeoulClient, extractResult, SeoulApiError } from '@/lib/seoul/client';
import { HOTSPOTS } from '@/lib/seoul/hotspots';
import { estimateCenter, normalizeCityData, normalizeFlpop, normalizeSales, normalizeStores, normalizeTradeArea, num } from '@/lib/seoul/normalize';
import { addDaysKst, formatKstRange, fromKst, kstDateStr, nightDayStr, parseSeoulTime, quarterLabel, recentQuarterCodes } from '@/lib/time';

describe('시간 유틸리티(KST)', () => {
  it('KST 날짜·시각을 UTC로 바꾼다', () => {
    expect(fromKst('2026-12-01', '18:00')!.toISOString()).toBe('2026-12-01T09:00:00.000Z');
    expect(fromKst('2026-12-01', '00:30')!.toISOString()).toBe('2026-11-30T15:30:00.000Z');
  });
  it('잘못된 날짜는 null', () => {
    expect(fromKst('2026-02-30', '10:00')).toBeNull();
    expect(fromKst('2026-13-01', '10:00')).toBeNull();
    expect(fromKst('20261201', '10:00')).toBeNull();
    expect(fromKst('2026-12-01', '25:00')).toBeNull();
  });
  it('열린데이터광장의 시각 형식 세 가지를 해석한다', () => {
    expect(parseSeoulTime('2026-12-01 01:25')!.toISOString()).toBe('2026-11-30T16:25:00.000Z');
    expect(parseSeoulTime('20261201 0110')!.toISOString()).toBe('2026-11-30T16:10:00.000Z');
    expect(parseSeoulTime('202612010200')!.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(parseSeoulTime('')).toBeNull();
    expect(parseSeoulTime(null)).toBeNull();
  });
  it('새벽 6시 전은 전날 밤으로 본다', () => {
    expect(nightDayStr(fromKst('2026-12-02', '01:00')!)).toBe('2026-12-01');
    expect(nightDayStr(fromKst('2026-12-02', '06:00')!)).toBe('2026-12-02');
  });
  it('날짜 더하기와 표시', () => {
    expect(addDaysKst('2026-12-31', 1)).toBe('2027-01-01');
    expect(kstDateStr(new Date('2026-12-01T15:00:00Z'))).toBe('2026-12-02');
    expect(formatKstRange(fromKst('2026-12-01', '22:00')!, fromKst('2026-12-02', '01:00')!)).toBe('12.1(화) 22:00–익일 01:00');
    expect(quarterLabel('20262')).toBe('2026년 2분기');
  });
  it('최근 분기 코드를 최신순으로 만든다', () => {
    expect(recentQuarterCodes(new Date('2026-12-01T00:00:00Z'), 4)).toEqual(['20264', '20263', '20262', '20261']);
    expect(recentQuarterCodes(new Date('2026-02-01T00:00:00Z'), 3)).toEqual(['20261', '20254', '20253']);
  });
});

describe('좌표 변환', () => {
  it('EPSG:5181 원점은 38°N 127°E', () => {
    const p = epsg5181ToWgs84(200000, 500000);
    expect(p.lat).toBeCloseTo(38, 6);
    expect(p.lng).toBeCloseTo(127, 6);
  });
  it('가로수길 상권 중심(201996, 446810)은 신사동 부근으로 변환된다', () => {
    const p = epsg5181ToWgs84(201996, 446810);
    // 실시간 도시데이터 "가로수길" 장소의 교통시설 좌표 중앙값(37.5222, 127.0229)과 300m 이내
    expect(haversineM(p.lat, p.lng, 37.522156, 127.02293)).toBeLessThan(300);
    expect(isInSeoulBounds(p.lat, p.lng)).toBe(true);
  });
  it('최근접 탐색은 거리 제한을 지킨다', () => {
    const cands = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.6, lng: 127.1 },
      { id: 'c', lat: null, lng: null },
    ];
    expect(nearest(37.501, 127.001, cands)?.item.id).toBe('a');
    expect(nearest(37.55, 127.05, cands, 1000)).toBeNull();
  });
});

describe('원본 행 정규화', () => {
  it('숫자는 문자열·지수 표기 모두 받는다', () => {
    expect(num('27575')).toBe(27575);
    expect(num(5.03135509e8)).toBe(503135509);
    expect(num('1,234')).toBe(1234);
    expect(num('-')).toBe(0);
    expect(num(null)).toBe(0);
  });
  it('영역-상권', () => {
    const a = normalizeTradeArea({
      TRDAR_SE_CD: 'A', TRDAR_SE_CD_NM: '골목상권', TRDAR_CD: '3110055', TRDAR_CD_NM: '황학동벼룩시장',
      XCNTS_VALUE: '201642', YDNTS_VALUE: '452260', SIGNGU_CD: '11140', SIGNGU_CD_NM: '중구',
      ADSTRD_CD: '11140670', ADSTRD_CD_NM: '황학동', RELM_AR: '27575',
    })!;
    expect(a.trdarCd).toBe('3110055');
    expect(a.areaSqm).toBe(27575);
    expect(a.lat).toBeCloseTo(37.57, 1);
    expect(a.lng).toBeCloseTo(127.02, 1);
    expect(normalizeTradeArea({ TRDAR_CD: '' })).toBeNull();
  });
  it('길단위인구·추정매출·점포', () => {
    const f = normalizeFlpop({ STDR_YYQU_CD: '20262', TRDAR_CD: '1', TOT_FLPOP_CO: 100, TMZON_17_21_FLPOP_CO: 20, TMZON_21_24_FLPOP_CO: 10 })!;
    expect(f).toMatchObject({ quarter: '20262', total: 100, tz1721: 20, tz2124: 10, tz0006: 0 });
    const s = normalizeSales({ STDR_YYQU_CD: '20262', TRDAR_CD: '1', SVC_INDUTY_CD: 'CS100001', SVC_INDUTY_CD_NM: '한식음식점', THSMON_SELNG_AMT: 1e9, TMZON_17_21_SELNG_AMT: 3e8, TMZON_21_24_SELNG_CO: 12 })!;
    expect(s).toMatchObject({ industryCd: 'CS100001', amount: 1e9, amt1721: 3e8, cnt2124: 12 });
    const st = normalizeStores({ STDR_YYQU_CD: '20262', TRDAR_CD: '1', SVC_INDUTY_CD: 'CS100001', SIMILR_INDUTY_STOR_CO: 5, STOR_CO: 4, FRC_STOR_CO: 1 })!;
    expect(st).toMatchObject({ totalCount: 5, storeCount: 4, franchise: 1 });
    expect(normalizeSales({ TRDAR_CD: '1' })).toBeNull();
  });
  const city = {
    AREA_NM: '광화문·덕수궁', AREA_CD: 'POI009',
    LIVE_PPLTN_STTS: [{ AREA_CONGEST_LVL: '여유', AREA_PPLTN_MIN: '3500', AREA_PPLTN_MAX: '4000', PPLTN_TIME: '2026-12-01 01:25' }],
    LIVE_CMRCL_STTS: { AREA_CMRCL_LVL: '한산한', AREA_SH_PAYMENT_CNT: '7', AREA_SH_PAYMENT_AMT_MIN: 70000, AREA_SH_PAYMENT_AMT_MAX: 80000, CMRCL_TIME: '20261201 0110' },
    WEATHER_STTS: [{ WEATHER_TIME: '2026-12-01 01:50', TEMP: '12.5', PRECIPITATION: '-', PRECPT_TYPE: '없음', PCP_MSG: '비 또는 눈 소식이 없어요.', PM10_INDEX: '보통', FCST24HOURS: [{ FCST_DT: '202612010300', TEMP: '11', PRECIPITATION: '-', PRECPT_TYPE: '없음', RAIN_CHANCE: '60', SKY_STTS: '흐림' }, { FCST_DT: '202612010400', TEMP: '10', PRECIPITATION: '빗방울', PRECPT_TYPE: '빗방울', RAIN_CHANCE: '60', SKY_STTS: '흐림' }, { TEMP: '9' }] }],
    BUS_STN_STTS: [{ BUS_STN_X: '126.976', BUS_STN_Y: '37.570' }, { BUS_STN_X: '126.978', BUS_STN_Y: '37.572' }],
    SUB_STTS: [{ SUB_STN_X: '126.977', SUB_STN_Y: '37.571' }],
  };
  it('실시간 도시데이터', () => {
    const s = normalizeCityData(city)!;
    expect(s).toMatchObject({
      areaCd: 'POI009', congestLevel: '여유', popMin: 3500, popMax: 4000, cmrclLevel: '한산한', payCnt: 7,
      payAmtMin: 70000, temp: 12.5, precipitation: null, precptType: '없음', skyStatus: '흐림', pm10Index: '보통',
    });
    expect(s.observedAt.toISOString()).toBe('2026-11-30T16:25:00.000Z');
    // 24시간 예보: 시각을 읽을 수 없는 칸은 버린다
    expect(s.forecast).toEqual([
      { at: '2026-11-30T18:00:00.000Z', temp: 11, rainChance: 60, precptType: '없음', sky: '흐림' },
      { at: '2026-11-30T19:00:00.000Z', temp: 10, rainChance: 60, precptType: '빗방울', sky: '흐림' },
    ]);
    expect(s.cmrclAt!.toISOString()).toBe('2026-11-30T16:10:00.000Z');
    expect(s.lat).toBeCloseTo(37.571, 3);
    expect(s.coordSource).toBe('derived:bus2+subway1');
  });
  it('상권·날씨가 빠져도 인구만으로 스냅샷을 만든다', () => {
    const s = normalizeCityData({ AREA_CD: 'POI001', AREA_NM: 'x', LIVE_PPLTN_STTS: city.LIVE_PPLTN_STTS })!;
    expect(s.cmrclLevel).toBeNull();
    expect(s.temp).toBeNull();
    expect(s.lat).toBeNull();
  });
  it('인구 현황이나 관측 시각이 없으면 버린다', () => {
    expect(normalizeCityData({ AREA_CD: 'POI001' })).toBeNull();
    expect(normalizeCityData({ AREA_CD: 'POI001', LIVE_PPLTN_STTS: [{ PPLTN_TIME: '' }] })).toBeNull();
  });
  it('좌표가 하나도 없으면 중심을 추정하지 않는다', () => {
    expect(estimateCenter({})).toBeNull();
  });
});

describe('OpenAPI 클라이언트', () => {
  const okBody = (service: string, rows: unknown[], total: number) => ({
    [service]: { list_total_count: total, RESULT: { CODE: 'INFO-000', MESSAGE: '정상' }, row: rows },
  });
  const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  function harness(responses: (() => Response | Promise<Response>)[], opts: Record<string, unknown> = {}) {
    let t = 0;
    const calls: { url: string; at: number }[] = [];
    const sleeps: number[] = [];
    const client = createSeoulClient({
      key: 'SECRETKEY',
      minIntervalMs: 300,
      baseBackoffMs: 100,
      now: () => t,
      sleep: async (ms) => {
        sleeps.push(ms);
        t += ms;
      },
      fetchImpl: (async (url: string) => {
        calls.push({ url: String(url), at: t });
        const next = responses.shift();
        if (!next) throw new Error('no more responses');
        return next();
      }) as unknown as typeof fetch,
      ...opts,
    });
    return { client, calls, sleeps };
  }

  it('결과 코드를 응답 형태별로 찾는다', () => {
    expect(extractResult({ RESULT: { CODE: 'INFO-200', MESSAGE: 'x' } })?.code).toBe('INFO-200');
    expect(extractResult({ 'RESULT.CODE': 'ERROR-500', 'RESULT.MESSAGE': 'x' })?.code).toBe('ERROR-500');
    expect(extractResult({ RESULT: { 'RESULT.CODE': 'INFO-000' }, CITYDATA: {} })?.code).toBe('INFO-000');
    expect(extractResult({ RESULT: { resultCode: 'INFO-000' } })?.code).toBe('INFO-000');
    expect(extractResult(okBody('TbgisTrdarRelm', [], 0))?.code).toBe('INFO-000');
  });

  it('1,000건씩 나눠 전체 행을 받는다', async () => {
    const page = (n: number) => Array.from({ length: n }, (_, i) => ({ i }));
    const { client, calls } = harness([
      () => res(okBody('VwsmTrdarFlpopQq', page(1000), 1648)),
      () => res(okBody('VwsmTrdarFlpopQq', page(648), 1648)),
    ]);
    const r = await client.fetchAllRows('VwsmTrdarFlpopQq', '20262');
    expect(r.rows).toHaveLength(1648);
    expect(calls.map((c) => c.url.split('/json/')[1])).toEqual(['VwsmTrdarFlpopQq/1/1000/20262', 'VwsmTrdarFlpopQq/1001/2000/20262']);
  });

  it('호출 사이에 최소 간격을 둔다', async () => {
    const { client, calls } = harness([
      () => res(okBody('TbgisTrdarRelm', [{}], 1)),
      () => res(okBody('TbgisTrdarRelm', [{}], 1)),
      () => res(okBody('TbgisTrdarRelm', [{}], 1)),
    ]);
    await Promise.all([client.request('TbgisTrdarRelm/1/1/'), client.request('TbgisTrdarRelm/1/1/'), client.request('TbgisTrdarRelm/1/1/')]);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(300);
    expect(calls[2].at - calls[1].at).toBeGreaterThanOrEqual(300);
  });

  it('서버 오류는 재시도하고 성공하면 결과를 돌려준다', async () => {
    const { client, calls } = harness([
      () => res({ 'RESULT.CODE': 'ERROR-500', 'RESULT.MESSAGE': '서버 오류' }),
      () => res({}, 503),
      () => res({ list_total_count: 1, RESULT: { 'RESULT.CODE': 'INFO-000' }, CITYDATA: { AREA_CD: 'POI009' } }),
    ]);
    const city = await client.fetchCityData('POI009');
    expect(city.AREA_CD).toBe('POI009');
    expect(calls).toHaveLength(3);
  });

  it('재시도 횟수를 넘기면 실패한다', async () => {
    const fail = () => res({ 'RESULT.CODE': 'ERROR-500', 'RESULT.MESSAGE': '서버 오류' });
    const { client, calls } = harness([fail, fail, fail, fail, fail], { maxRetries: 2 });
    await expect(client.fetchCityData('POI009')).rejects.toMatchObject({ code: 'ERROR-500' });
    expect(calls).toHaveLength(3);
  });

  it('인증키 오류처럼 재시도해도 소용없는 오류는 바로 실패한다', async () => {
    const { client, calls } = harness([() => res({ RESULT: { CODE: 'INFO-100', MESSAGE: '인증키가 유효하지 않습니다.' } })]);
    await expect(client.request('TbgisTrdarRelm/1/1/')).rejects.toBeInstanceOf(SeoulApiError);
    expect(calls).toHaveLength(1);
  });

  it('데이터 없음(INFO-200)은 오류가 아니라 빈 결과다', async () => {
    const { client } = harness([() => res({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } })]);
    expect(await client.quarterExists('VwsmTrdarSelngQq', '20263')).toBe(false);
  });

  it('하루 호출 상한을 넘기면 호출하지 않는다', async () => {
    const { client, calls } = harness([() => res(okBody('TbgisTrdarRelm', [{}], 1)), () => res(okBody('TbgisTrdarRelm', [{}], 1))], { dailyBudget: 1 });
    await client.request('TbgisTrdarRelm/1/1/');
    await expect(client.request('TbgisTrdarRelm/1/1/')).rejects.toMatchObject({ code: 'BUDGET' });
    expect(calls).toHaveLength(1);
  });

  it('오류 메시지에 인증키를 남기지 않는다', async () => {
    const { client } = harness([() => { throw new TypeError('fetch failed http://openapi.seoul.go.kr:8088/SECRETKEY/json/x'); }], { maxRetries: 0 });
    await client.request('TbgisTrdarRelm/1/1/').catch((e: Error) => expect(e.message).not.toContain('SECRETKEY'));
  });
});

describe('실시간 수집 회차', () => {
  const city = (areaCd: string) => ({
    AREA_CD: areaCd,
    AREA_NM: areaCd,
    LIVE_PPLTN_STTS: [{ AREA_CONGEST_LVL: '여유', AREA_PPLTN_MIN: '100', AREA_PPLTN_MAX: '200', PPLTN_TIME: '2026-12-01 19:00' }],
  });

  it('API가 계속 실패하면 연속 3회에서 멈추고 남은 장소는 호출하지 않는다', async () => {
    let calls = 0;
    const logs: string[] = [];
    const rt = await fetchRealtimeLive(
      { fetchCityData: async () => { calls += 1; throw new SeoulApiError('응답 시간 초과', 'TIMEOUT', true); } },
      (m) => logs.push(m),
    );
    expect(calls).toBe(REALTIME_MAX_CONSECUTIVE_FAILS);
    expect(rt.snapshots).toHaveLength(0);
    expect(rt.failed).toHaveLength(HOTSPOTS.length);
    expect(logs.some((m) => m.includes('API 장애'))).toBe(true);
  });

  it('드문드문 실패하는 장소는 건너뛰고 끝까지 수집한다', async () => {
    let calls = 0;
    const rt = await fetchRealtimeLive({
      fetchCityData: async (cd: string) => {
        calls += 1;
        if (calls % 4 === 0) throw new SeoulApiError('서버 오류', 'ERROR-500', true);
        return city(cd);
      },
    });
    expect(calls).toBe(HOTSPOTS.length);
    expect(rt.snapshots.length + rt.failed.length).toBe(HOTSPOTS.length);
    expect(rt.failed).toHaveLength(Math.floor(HOTSPOTS.length / 4));
  });

  it('하루 호출 상한에 걸리면 바로 멈춘다', async () => {
    let calls = 0;
    const rt = await fetchRealtimeLive({
      fetchCityData: async (cd: string) => {
        calls += 1;
        if (calls > 5) throw new SeoulApiError('상한', 'BUDGET', false);
        return city(cd);
      },
    });
    expect(calls).toBe(6);
    expect(rt.snapshots).toHaveLength(5);
    expect(rt.failed).toHaveLength(HOTSPOTS.length - 5);
  });
});
