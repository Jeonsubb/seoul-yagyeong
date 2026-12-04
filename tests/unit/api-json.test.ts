import { describe, expect, it } from 'vitest';
import { applicationSchema, checkinSchema, decisionSchema, jsonToObject, parseJson, salesSchema, slotSchema } from '@/lib/validation';

// JSON API는 폼과 같은 스키마를 쓴다. JSON의 숫자·불리언·null이 폼 값과 같은 뜻으로 읽히는지 확인한다.
describe('JSON 본문 검증', () => {
  it('숫자와 불리언을 폼 값처럼 읽는다', () => {
    expect(jsonToObject({ a: 7, b: true, c: false, d: null, e: 'x', allowedTypes: ['GOODS', 3] })).toEqual({ a: '7', b: 'true', c: 'false', e: 'x', allowedTypes: ['GOODS'] });
    expect(jsonToObject(null)).toEqual({});
    expect(jsonToObject([1, 2])).toEqual({});
  });

  it('체크박스 항목은 true만 동의로 본다', () => {
    const base = { contentType: 'GOODS', title: '달빛 마켓', intro: '핸드메이드 소품을 파는 마켓이에요.', plan: '테이블 두 개로 운영하고 22시에 철수해요.' };
    const yes = parseJson(applicationSchema, { ...base, agreeRules: true });
    expect(yes.ok).toBe(true);
    if (yes.ok) expect(yes.data.targetAges).toEqual([]);
    const no = parseJson(applicationSchema, { ...base, agreeRules: false });
    expect(no.ok).toBe(false);
    if (!no.ok) expect(no.state.fieldErrors?.agreeRules).toBe('운영 규칙에 동의해야 지원할 수 있어요.');
    const d = parseJson(decisionSchema, { decision: 'accept', agreeRules: true, note: null });
    expect(d.ok && d.data).toEqual({ note: null, agreeRules: true });
  });

  it('숫자 항목은 숫자와 숫자 문자열을 모두 받는다', () => {
    expect(parseJson(salesSchema, { salesAmount: 120000 })).toEqual({ ok: true, data: { salesAmount: 120000 } });
    expect(parseJson(salesSchema, { salesAmount: '0' })).toEqual({ ok: true, data: { salesAmount: 0 } });
    // 빈 값을 0원으로 받아들이지 않는다(폼과 같다)
    expect(parseJson(salesSchema, {}).ok).toBe(false);
    expect(parseJson(salesSchema, { salesAmount: null }).ok).toBe(false);
  });

  it('빠진 항목은 한국어 문구로 알려 준다', () => {
    const r = parseJson(slotSchema, { title: '금요일 자리' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.state.message).toBe('입력한 내용을 다시 확인해 주세요.');
    expect(r.state.fieldErrors?.date).toBe('필수 항목이에요.');
    expect(r.state.fieldErrors?.feeType).toBe('값을 확인해 주세요.');
    for (const msg of Object.values(r.state.fieldErrors ?? {})) expect(msg).toMatch(/[가-힣]/);
  });

  it('선택 문항은 null이나 빈 값이면 비운 것으로 본다', () => {
    const r = parseJson(checkinSchema, { token: 'abcdefgh-12345678', reason: null, nextAction: '' });
    expect(r.ok && r.data).toEqual({ token: 'abcdefgh-12345678', reason: null, nextAction: null });
  });
});
