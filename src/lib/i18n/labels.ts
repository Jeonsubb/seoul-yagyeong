// 저장된 한국어 값(서울시 응답의 혼잡도·날씨, 신고 사유)을 화면에 보일 때만 문구 키로 바꾼다.
// 저장하는 값과 비교에 쓰는 값은 한국어 그대로 둔다. 표에 없는 값은 받은 글자 그대로 보여 준다.

import type { Translate } from './config';
import type { MessageKey } from './ko';

const CONGEST_LEVEL_KEY: Record<string, MessageKey> = {
  여유: 'congest.level.relaxed',
  보통: 'congest.level.normal',
  '약간 붐빔': 'congest.level.slightlyCrowded',
  붐빔: 'congest.level.crowded',
};

const SKY_KEY: Record<string, MessageKey> = {
  맑음: 'weather.sky.clear',
  구름조금: 'weather.sky.partlyCloudy',
  구름많음: 'weather.sky.mostlyCloudy',
  흐림: 'weather.sky.cloudy',
};

const PRECIP_KEY: Record<string, MessageKey> = {
  비: 'weather.precip.rain',
  눈: 'weather.precip.snow',
  '비 또는 눈': 'weather.precip.rainOrSnow',
  '비/눈': 'weather.precip.rainOrSnow',
  진눈깨비: 'weather.precip.sleet',
  소나기: 'weather.precip.shower',
  빗방울: 'weather.precip.drizzle',
  눈날림: 'weather.precip.flurry',
  빗방울눈날림: 'weather.precip.drizzleFlurry',
};

const ABUSE_REASON_KEY: Record<string, MessageKey> = {
  '허위·과장 정보': 'report.reason.false',
  '불법·위험 행위': 'report.reason.illegal',
  '부적절한 표현': 'report.reason.inappropriate',
  '사기·금전 요구': 'report.reason.scam',
  기타: 'report.reason.other',
};

const lookup = (table: Record<string, MessageKey>) => (value: string, t: Translate) => {
  const key = Object.hasOwn(table, value) ? table[value] : undefined;
  return key ? t(key) : value;
};

/** 혼잡도 단계: 여유·보통·약간 붐빔·붐빔 */
export const congestLevelText = lookup(CONGEST_LEVEL_KEY);
/** 하늘 상태: 맑음·구름조금·구름많음·흐림 */
export const skyText = lookup(SKY_KEY);
/** 강수 형태: 비·눈·소나기 등 ("없음"은 화면에서 따로 거른다) */
export const precipText = lookup(PRECIP_KEY);
/** 신고 사유(ABUSE_REASONS) */
export const abuseReasonText = lookup(ABUSE_REASON_KEY);

/** "혼잡도 여유" 같은 배지 문구 */
export function congestText(level: string, t: Translate): string {
  return t('congest.label', { level: congestLevelText(level, t) });
}

/** "3℃ 맑음"처럼 기온과 날씨를 한 줄로 잇는다. 없는 값은 건너뛴다. */
export function weatherText(w: { temp: number | null; sky: string | null; precptType?: string | null }, t: Translate): string {
  return [
    w.temp != null ? t('weather.temp', { n: Math.round(w.temp) }) : null,
    w.sky ? skyText(w.sky, t) : null,
    w.precptType && w.precptType !== '없음' ? precipText(w.precptType, t) : null,
  ]
    .filter(Boolean)
    .join(' ');
}
