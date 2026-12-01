// 한국 표준시(KST, UTC+9, 서머타임 없음) 기준 시간 유틸리티.
// DB에는 UTC로 저장하고 화면 표시와 "오늘 밤" 판정은 모두 KST로 한다.

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DOW = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 야간 판정 시작 시각(시). 과제 정의에 따라 17시 이후를 야간으로 본다. */
export const NIGHT_START_HOUR = 17;
/** "밤 하루"의 경계. 06시 이전의 새벽은 전날 밤에 속한다. */
export const NIGHT_DAY_BOUNDARY_HOUR = 6;

export interface KstParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: number;
}

export function kstParts(d: Date): KstParts {
  const k = new Date(d.getTime() + KST_OFFSET_MS);
  return {
    year: k.getUTCFullYear(),
    month: k.getUTCMonth() + 1,
    day: k.getUTCDate(),
    hour: k.getUTCHours(),
    minute: k.getUTCMinutes(),
    dow: k.getUTCDay(),
  };
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** KST 날짜 문자열 YYYY-MM-DD */
export function kstDateStr(d: Date): string {
  const p = kstParts(d);
  return `${p.year}-${p2(p.month)}-${p2(p.day)}`;
}

/** KST 시각 문자열 HH:mm */
export function kstTimeStr(d: Date): string {
  const p = kstParts(d);
  return `${p2(p.hour)}:${p2(p.minute)}`;
}

/** KST 날짜(YYYY-MM-DD)와 시각(HH:mm)을 Date(UTC)로 바꾼다. 형식이 틀리면 null. */
export function fromKst(dateStr: string, timeStr = '00:00'): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const tm = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!dm || !tm) return null;
  const [y, mo, da] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const [h, mi] = [Number(tm[1]), Number(tm[2])];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const utc = Date.UTC(y, mo - 1, da, h, mi) - KST_OFFSET_MS;
  const d = new Date(utc);
  // 2월 30일 같은 잘못된 날짜 거르기
  if (kstDateStr(d) !== dateStr) return null;
  return d;
}

/** KST 기준 날짜에 일수를 더한 YYYY-MM-DD */
export function addDaysKst(dateStr: string, days: number): string {
  const d = fromKst(dateStr, '12:00');
  if (!d) throw new Error(`잘못된 날짜: ${dateStr}`);
  return kstDateStr(new Date(d.getTime() + days * 86400000));
}

/**
 * 서울 열린데이터광장 응답의 시각 문자열(KST)을 Date로 바꾼다.
 * 확인된 형식: "2026-12-01 01:25", "20261201 0110", "202612010200"
 */
export function parseSeoulTime(s: unknown): Date | null {
  if (typeof s !== 'string') return null;
  const t = s.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(t);
  if (!m) m = /^(\d{4})(\d{2})(\d{2}) ?(\d{2})(\d{2})$/.exec(t);
  if (!m) return null;
  return fromKst(`${m[1]}-${m[2]}-${m[3]}`, `${m[4]}:${m[5]}`);
}

/** 그 시각이 속한 "밤 하루"의 KST 날짜. 새벽 6시 전은 전날로 친다. */
export function nightDayStr(d: Date): string {
  return kstDateStr(new Date(d.getTime() - NIGHT_DAY_BOUNDARY_HOUR * 3600000));
}

/** 야간 시간대(17~24시)인지 */
export function isNightHourKst(d: Date): boolean {
  return kstParts(d).hour >= NIGHT_START_HOUR;
}

export function dowLabel(d: Date): string {
  return DOW[kstParts(d).dow];
}

/** "12월 1일(화)" */
export function formatKstDate(d: Date): string {
  const p = kstParts(d);
  return `${p.month}월 ${p.day}일(${DOW[p.dow]})`;
}

/** "12월 1일(화) 18:00" */
export function formatKstDateTime(d: Date): string {
  return `${formatKstDate(d)} ${kstTimeStr(d)}`;
}

/** "12월 1일(화) 18:00~22:00" (자정을 넘기면 종료 쪽에 "익일" 표기) */
export function formatKstRange(start: Date, end: Date): string {
  const sameDay = kstDateStr(start) === kstDateStr(end);
  return `${formatKstDate(start)} ${kstTimeStr(start)}~${sameDay ? '' : '익일 '}${kstTimeStr(end)}`;
}

/** "2026.12.01 18:00" 형태의 간결한 기준 시각 */
export function formatKstStamp(d: Date): string {
  const p = kstParts(d);
  return `${p.year}.${p2(p.month)}.${p2(p.day)} ${p2(p.hour)}:${p2(p.minute)}`;
}

/** 분기 코드(20262) → "2026년 2분기" */
export function quarterLabel(q: string): string {
  const m = /^(\d{4})([1-4])$/.exec(q);
  return m ? `${m[1]}년 ${m[2]}분기` : q;
}

/** 기준 시각에서 과거로 n개 분기 코드를 최신순으로 만든다. */
export function recentQuarterCodes(now: Date, n: number): string[] {
  const p = kstParts(now);
  let y = p.year;
  let q = Math.floor((p.month - 1) / 3) + 1;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${y}${q}`);
    q -= 1;
    if (q === 0) {
      q = 4;
      y -= 1;
    }
  }
  return out;
}

/** 두 시각의 KST 날짜 차이(일). 같은 날이면 0. */
export function kstDayDiff(from: Date, to: Date): number {
  const a = fromKst(kstDateStr(from), '12:00')!.getTime();
  const b = fromKst(kstDateStr(to), '12:00')!.getTime();
  return Math.round((b - a) / 86400000);
}

/** "오늘" / "내일" / "12.3 목" */
export function relativeDayLabel(now: Date, d: Date): string {
  const diff = kstDayDiff(now, d);
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  if (diff === -1) return '어제';
  const p = kstParts(d);
  return `${p.month}.${p.day} ${DOW[p.dow]}`;
}

/** 마감까지 남은 날: "마감" / "오늘 마감" / "D-3" */
export function dDayLabel(now: Date, deadline: Date): string {
  if (deadline.getTime() <= now.getTime()) return '마감';
  const diff = kstDayDiff(now, deadline);
  return diff === 0 ? '오늘 마감' : `D-${diff}`;
}

/** "12.01 19:10" 형태의 짧은 기준 시각 */
export function formatKstShort(d: Date): string {
  const p = kstParts(d);
  return `${p2(p.month)}.${p2(p.day)} ${p2(p.hour)}:${p2(p.minute)}`;
}
