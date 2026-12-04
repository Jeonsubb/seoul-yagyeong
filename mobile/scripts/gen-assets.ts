// 야치 SVG에서 앱 아이콘과 스플래시 이미지를 만든다. 그림은 웹과 같은 생성 함수(src/components/pamini/svg.ts)를 쓴다.
//   npm run assets
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { paminiSvg } from '../../src/components/pamini/svg';

const outDir = path.resolve(__dirname, '../assets/images');
const SIZE = 1024;

/** 바깥 <svg> 태그를 떼어 다른 SVG 안에 놓을 수 있게 한다. */
function inner(svg: string): string {
  return svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
}

/** 1024 캔버스 가운데에 야치를 놓는다. scale은 캔버스 대비 캐릭터 크기다. */
function canvas(opts: { background?: string; scale: number; dy?: number }): string {
  const size = Math.round(SIZE * opts.scale);
  const x = Math.round((SIZE - size) / 2);
  const y = x + Math.round((opts.dy ?? 0) * SIZE);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    (opts.background ? `<rect width="${SIZE}" height="${SIZE}" fill="${opts.background}"/>` : '') +
    `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 120 120">${inner(paminiSvg({ expression: 'excited' }))}</svg>` +
    `</svg>`
  );
}

async function png(svg: string, file: string, flatten?: string) {
  let img = sharp(Buffer.from(svg), { density: 300 }).resize(SIZE, SIZE);
  // iOS 아이콘은 투명도가 있으면 안 된다
  if (flatten) img = img.flatten({ background: flatten });
  await img.png().toFile(path.join(outDir, file));
  console.log('wrote', path.join('assets/images', file));
}

/** app.json의 splash·adaptiveIcon 바탕색과 같아야 한다 */
const ICON_BG = '#E3E8FF';

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  // 바탕: 첫 화면 야경 카드의 하늘색. 노랑 바탕에서는 야치의 등불과 발이 묻혀서 바꿨다.
  // 남색 몸, 흰 배, 노란 등불이 모두 또렷하게 보인다. (웹 아이콘은 scripts/gen-icons.ts가 따로 만든다)
  const bg = ICON_BG;
  // 앱 아이콘(iOS·공용): 가장자리까지 바탕색, 모서리는 OS가 깎는다
  await png(canvas({ background: bg, scale: 0.74, dy: -0.01 }), 'icon.png', bg);
  // Android 적응형 아이콘의 앞 그림: 가운데 66% 안전 영역 안에 들어가게 작게 놓는다(바탕색은 app.json)
  await png(canvas({ scale: 0.56, dy: -0.01 }), 'android-icon-foreground.png');
  // 스플래시: 하늘색 바탕(app.json) 위에 놓일 투명 그림
  await png(canvas({ scale: 0.92 }), 'splash-icon.png');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
