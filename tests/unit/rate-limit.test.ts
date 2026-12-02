import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({ headers: async () => new Map() }));

import { hit, resetRateLimits } from '@/lib/rate-limit';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { checkUpload, sniffImage, UploadError } from '@/lib/upload';

describe('요청 제한', () => {
  beforeEach(() => resetRateLimits());

  it('창 안에서 한도를 넘으면 막고, 남은 시간을 알려 준다', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(hit('k', 3, 60_000, t0 + i).ok).toBe(true);
    const blocked = hit('k', 3, 60_000, t0 + 10_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(50);
  });
  it('창이 지나면 다시 허용한다', () => {
    const t0 = 2_000_000;
    for (let i = 0; i < 4; i++) hit('k', 3, 60_000, t0);
    expect(hit('k', 3, 60_000, t0 + 60_001).ok).toBe(true);
  });
  it('키가 다르면 따로 센다', () => {
    for (let i = 0; i < 4; i++) hit('login:1.1.1.1:a@x.com', 3, 60_000, 5);
    expect(hit('login:1.1.1.1:a@x.com', 3, 60_000, 6).ok).toBe(false);
    expect(hit('login:1.1.1.1:b@x.com', 3, 60_000, 6).ok).toBe(true);
  });
});

describe('비밀번호 해시', () => {
  it('해시로 저장하고 원문과 대조한다', async () => {
    const h = await hashPassword('yagyeong1234');
    expect(h).not.toContain('yagyeong1234');
    expect(h.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('yagyeong1234', h)).toBe(true);
    expect(await verifyPassword('yagyeong12345', h)).toBe(false);
  });
  it('같은 비밀번호도 매번 다른 해시가 나온다(솔트)', async () => {
    expect(await hashPassword('abcd1234')).not.toBe(await hashPassword('abcd1234'));
  });
  it('형식이 깨진 해시는 거부한다', async () => {
    expect(await verifyPassword('x', 'plain-text')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$999999999$8$1$AAAA$AAAA')).toBe(false);
  });
});

describe('업로드 형식·용량 검사', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  const html = new TextEncoder().encode('<html><script>alert(1)</script>');
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">');

  it('파일 내용의 앞부분으로 형식을 판별한다', () => {
    expect(sniffImage(jpeg)).toBe('jpeg');
    expect(sniffImage(png)).toBe('png');
    expect(sniffImage(webp)).toBe('webp');
    expect(sniffImage(html)).toBeNull();
    expect(sniffImage(svg)).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
  it('용량 초과·빈 파일·허용하지 않는 형식을 거부한다', () => {
    const max = 5 * 1024 * 1024;
    expect(checkUpload(1000, jpeg, max)).toBe('jpeg');
    expect(() => checkUpload(max + 1, jpeg, max)).toThrow(UploadError);
    expect(() => checkUpload(0, jpeg, max)).toThrow(UploadError);
    expect(() => checkUpload(1000, html, max)).toThrow(UploadError);
    expect(() => checkUpload(1000, svg, max)).toThrow(UploadError);
  });
});
