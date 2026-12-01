// 파민이 SVG에서 앱 아이콘·파비콘·공유 미리보기 이미지를 만든다. 외부 이미지는 쓰지 않는다.
//   npm run icons
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PAMINI_COLORS, PAMINI_EXPRESSIONS, paminiSvg } from '../src/components/pamini/svg';

const root = path.resolve(__dirname, '..');
const out = (p: string) => path.join(root, p);

/** SVG 문자열에서 바깥 <svg> 태그를 떼고 다른 SVG 안에 배치할 수 있게 한다. */
function inner(svg: string): string {
  return svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
}

function place(svg: string, x: number, y: number, size: number): string {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 120 120">${inner(svg)}</svg>`;
}

async function png(svg: string, file: string, size: number) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(out(file));
  console.log('wrote', file);
}

async function main() {
  fs.mkdirSync(out('public/icons'), { recursive: true });

  // 앱 아이콘: 남색 둥근 사각 배경 + 신난 파민이
  const appIcon = paminiSvg({ expression: 'excited', background: true });
  fs.writeFileSync(out('src/app/icon.svg'), paminiSvg({ expression: 'default', glow: 3, simple: true, background: true }));
  await png(appIcon, 'public/icons/icon-192.png', 192);
  await png(appIcon, 'public/icons/icon-512.png', 512);
  await png(appIcon, 'public/icons/apple-touch-icon.png', 180);
  await png(paminiSvg({ expression: 'default', glow: 3, simple: true, background: true }), 'public/icons/favicon-32.png', 32);

  // 마스커블 아이콘: 안전 영역(가운데 80%) 안에 캐릭터를 넣고 배경을 가장자리까지 채운다
  const maskable =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${PAMINI_COLORS.night}"/>` +
    place(paminiSvg({ expression: 'excited' }), 21, 21, 78) +
    `</svg>`;
  await png(maskable, 'public/icons/maskable-512.png', 512);

  // 공유 링크 미리보기 (1200×630): 앱 화면과 같은 밝은 종이색 바탕
  const font = 'Apple SD Gothic Neo, Noto Sans KR, sans-serif';
  const og =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">` +
    `<rect width="1200" height="630" fill="#FAF8F3"/>` +
    `<rect x="90" y="262" width="372" height="34" fill="#FFE58A"/>` +
    place(paminiSvg({ expression: 'excited' }), 760, 125, 380) +
    `<text x="88" y="285" font-family="${font}" font-weight="800" font-size="128" fill="#1C1A17">밤자리</text>` +
    `<text x="92" y="372" font-family="${font}" font-weight="600" font-size="40" fill="#33302B">서울의 밤, 비어 있는 자리를</text>` +
    `<text x="92" y="428" font-family="${font}" font-weight="600" font-size="40" fill="#33302B">청년 운영자와 데이터로 연결해요</text>` +
    `<text x="92" y="520" font-family="${font}" font-size="25" fill="#5F5A51">서울 열린데이터광장 공공데이터 활용 시범 서비스</text>` +
    `<text x="92" y="556" font-family="${font}" font-size="25" fill="#5F5A51">서울시 공식 서비스가 아닙니다</text>` +
    `</svg>`;
  await sharp(Buffer.from(og)).png().toFile(out('public/og.png'));
  console.log('wrote public/og.png');

  // 표정 6종 모음 (docs/character.md에서 사용)
  const cell = 200;
  const sheet =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cell * 6}" height="${cell + 40}" viewBox="0 0 ${cell * 6} ${cell + 40}">` +
    `<rect width="${cell * 6}" height="${cell + 40}" fill="${PAMINI_COLORS.night}"/>` +
    PAMINI_EXPRESSIONS.map(
      (e, i) =>
        place(paminiSvg({ expression: e.key }), i * cell + 30, 16, 140) +
        `<text x="${i * cell + 100}" y="${cell + 12}" text-anchor="middle" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif" font-size="22" font-weight="600" fill="#F6F2E4">${e.label}</text>`,
    ).join('') +
    `</svg>`;
  await sharp(Buffer.from(sheet)).png().toFile(out('docs/assets/pamini-expressions.png'));
  console.log('wrote docs/assets/pamini-expressions.png');

  // 불빛 밝기 4단계 + 16px 단순형
  const glowSheet =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cell * 5}" height="${cell + 40}" viewBox="0 0 ${cell * 5} ${cell + 40}">` +
    `<rect width="${cell * 5}" height="${cell + 40}" fill="${PAMINI_COLORS.night}"/>` +
    ([0, 1, 2, 3] as const)
      .map(
        (g, i) =>
          place(paminiSvg({ expression: g === 0 ? 'sleepy' : g === 3 ? 'excited' : 'default', glow: g }), i * cell + 30, 16, 140) +
          `<text x="${i * cell + 100}" y="${cell + 12}" text-anchor="middle" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif" font-size="22" font-weight="600" fill="#F6F2E4">밝기 ${g}</text>`,
      )
      .join('') +
    place(paminiSvg({ simple: true, glow: 3 }), 4 * cell + 20, 60, 16) +
    place(paminiSvg({ simple: true, glow: 3 }), 4 * cell + 50, 52, 32) +
    place(paminiSvg({ simple: true, glow: 3 }), 4 * cell + 100, 36, 64) +
    `<text x="${4 * cell + 100}" y="${cell + 12}" text-anchor="middle" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif" font-size="22" font-weight="600" fill="#F6F2E4">16·32·64px</text>` +
    `</svg>`;
  await sharp(Buffer.from(glowSheet)).png().toFile(out('docs/assets/pamini-glow.png'));
  console.log('wrote docs/assets/pamini-glow.png');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
