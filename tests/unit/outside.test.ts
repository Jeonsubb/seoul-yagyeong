import { describe, expect, it } from 'vitest';
import { districtFromAddress, isKidsOnly, isNightTime, isOnDay, normalizeCultureEvent, normalizeNightView, outsideTypeOf, stripHtml, timesIn, endMinuteOf } from '@/lib/domain/outside';

describe('밤 시간 판단', () => {
  it('저녁 7시 이후에 시작하면 밤이다', () => {
    expect(isNightTime('평일 19:30, 주말 15:00')).toBe(true);
    expect(isNightTime('매주 수요일 19:00 - 21:00')).toBe(true);
    expect(isNightTime('19시 30분')).toBe(true);
  });
  it('7시 반 이후까지 열면 밤이다', () => {
    expect(isNightTime('18:00~20:00')).toBe(true);
    expect(isNightTime('화-금 10:00~20:00 / 토 10:00~18:00')).toBe(true);
    expect(isNightTime('9:00~22:00')).toBe(true);
  });
  it('7시에 닫거나 낮에만 하면 밤이 아니다', () => {
    expect(isNightTime('10:00~19:00')).toBe(false);
    expect(isNightTime('토요일 15:00~15:50')).toBe(false);
    expect(isNightTime('연중무휴')).toBe(false);
    expect(isNightTime('')).toBe(false);
  });
  it('밤 표현이 있으면 밤이다', () => {
    expect(isNightTime('일몰 30분후 점등 ~ 23:00 소등')).toBe(true);
    expect(isNightTime('야간 개장')).toBe(true);
  });
  it('범위의 끝 시각을 구분한다', () => {
    expect(timesIn('10:00~19:00')).toEqual([
      { minute: 600, end: false },
      { minute: 1140, end: true },
    ]);
  });
});

describe('대상', () => {
  it('어린이·학생만 대상이면 밤 즐길거리로 보지 않는다', () => {
    expect(isKidsOnly('초등학교 1~6학년')).toBe(true);
    expect(isKidsOnly('고교생')).toBe(true);
    expect(isKidsOnly('초등학생 이상 관람가')).toBe(true);
    expect(isKidsOnly('누구나')).toBe(false);
    expect(isKidsOnly('청소년 및 성인')).toBe(false);
    expect(isKidsOnly('')).toBe(false);
  });
});

describe('정규화', () => {
  const event = {
    CODENAME: '콘서트',
    GUNAME: '용산구',
    TITLE: '[용산문화재단] 해설이 있는 탱고',
    DATE: '2026-12-05~2026-12-05',
    PLACE: '용산아트홀 대극장 미르',
    USE_TRGT: '누구나',
    USE_FEE: '',
    PLAYER: '',
    PROGRAM: '',
    ETC_DESC: '',
    ORG_LINK: 'https://example.org/x',
    MAIN_IMG: 'https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=abc&thumb=Y',
    STRTDATE: '2026-12-05 00:00:00.0',
    END_DATE: '2026-12-05 00:00:00.0',
    LOT: '126.9902',
    LAT: '37.5326',
    IS_FREE: '무료',
    HMPG_ADDR: 'https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160123&menuNo=200008',
    PRO_TIME: '18:00~19:30',
  };

  it('문화행사: 출처 키, 날짜, 좌표, 밤 여부, 무료 여부', () => {
    const s = normalizeCultureEvent(event)!;
    expect(s.sourceKey).toBe('160123');
    expect(s.startDate).toBe('2026-12-05');
    expect(s.endDate).toBe('2026-12-05');
    expect(s.lat).toBeCloseTo(37.5326);
    expect(s.lng).toBeCloseTo(126.9902);
    expect(s.nightOk).toBe(true);
    expect(s.isFree).toBe(true);
    expect(s.url).toContain('cultcode=160123');
    expect(s.district).toBe('용산구');
  });

  it('문화행사: 좌표가 서울 밖이거나 없으면 버린다', () => {
    expect(normalizeCultureEvent({ ...event, LAT: '', LOT: '' })).toBeNull();
    expect(normalizeCultureEvent({ ...event, LAT: '35.1', LOT: '129.0' })).toBeNull();
  });

  it('야경명소: 주소에서 자치구를 읽고, 설명의 태그를 걷어 낸다', () => {
    const s = normalizeNightView({
      SUBJECT_CD: '공공시설',
      TITLE: '반포대교 달빛무지개 분수',
      ADDR: '서울특별시 서초구 신반포로11길 40',
      LA: '37.5145',
      LO: '126.9979',
      OPERATING_TIME: '성수기 19:30, 20:00',
      FREE_YN: '무료',
      ENTR_FEE: '',
      URL: 'https://hangang.seoul.go.kr',
      CONTENTS: '<p>세계에서 가장 긴 교량 분수</p>\r\n<p>&nbsp;야경</p>',
      SUBWAY: '3호선 고속터미널역',
      BUS: '',
    })!;
    expect(s.district).toBe('서초구');
    expect(s.nightOk).toBe(true);
    expect(s.description).toBe('세계에서 가장 긴 교량 분수\n야경');
    expect(s.transit).toBe('3호선 고속터미널역');
  });
});

describe('보조 함수', () => {
  it('자치구', () => {
    expect(districtFromAddress('서울특별시 중구 세종대로 110')).toBe('중구');
    expect(districtFromAddress('서울 영등포구 여의동로 330')).toBe('영등포구');
    expect(districtFromAddress('경기도 어딘가')).toBeNull();
  });
  it('기간', () => {
    expect(isOnDay({ startDate: '2026-12-01', endDate: '2026-12-05' }, '2026-12-05')).toBe(true);
    expect(isOnDay({ startDate: '2026-12-06', endDate: '2026-12-08' }, '2026-12-05')).toBe(false);
    expect(isOnDay({ startDate: null, endDate: null }, '2026-12-05')).toBe(true);
  });
  it('분류를 유형 칩과 맞춘다', () => {
    expect(outsideTypeOf('콘서트')).toBe('PERFORMANCE');
    expect(outsideTypeOf('뮤지컬/오페라')).toBe('PERFORMANCE');
    expect(outsideTypeOf('전시/미술')).toBe('EXHIBITION');
    expect(outsideTypeOf('교육/체험')).toBe('CLASS');
    expect(outsideTypeOf('기타')).toBeNull();
  });
  it('HTML 걷어 내기', () => {
    expect(stripHtml('<p>a&amp;b</p><br/>c')).toBe('a&b\nc');
    expect(stripHtml('상&middot;하류 &#8231; &#x2F; &unknown;')).toBe('상·하류 ‧ / &unknown;');
  });
});

describe('끝나는 시각 읽기', () => {
  it('범위의 끝으로 적힌 가장 늦은 시각을 읽는다', () => {
    expect(endMinuteOf('19:30~21:00')).toBe(21 * 60);
    expect(endMinuteOf('화~금 10:00~18:00, 토 10:00 ~ 22:00')).toBe(22 * 60);
    expect(endMinuteOf('19시 30분 ~ 21시')).toBe(21 * 60);
  });
  it('시작 시각만 있으면 읽지 못한다', () => {
    expect(endMinuteOf('19:30')).toBeNull();
    expect(endMinuteOf('평일 19:30, 주말 15:00')).toBeNull();
    expect(endMinuteOf('상시')).toBeNull();
  });
});
