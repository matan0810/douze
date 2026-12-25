/**
 * Writes every brand file from the mark in scripts/ball.ts: the ball and the favicon (SVG),
 * the home-screen icons and the card a chat shows for the site's address (PNG, drawn in
 * Chromium with the site's own fonts). Drawn once and committed; run again after a change:
 *
 *   node scripts/brand.ts
 */
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { ballSvg } from './ball.ts';
import { drawnFrom, STAMP } from './brandStamp.ts';

const root = new URL('../', import.meta.url);
const file = (path: string) => new URL(path, root);
const ball = ballSvg();
const favicon = ballSvg({ string: false, glow: false, tight: true });
await writeFile(file('public/brand/ball.svg'), ball);
await writeFile(file('public/favicon.svg'), favicon);

const font = async (path: string) =>
  `data:font/woff2;base64,${(await readFile(file(`node_modules/${path}`))).toString('base64')}`;
const syne = await font('@fontsource/syne/files/syne-latin-800-normal.woff2');
const stage = await font('@fontsource/karantina/files/karantina-hebrew-700-normal.woff2');
const stageLatin = await font('@fontsource/karantina/files/karantina-latin-700-normal.woff2');
const svg = (text: string) => `data:image/svg+xml;base64,${Buffer.from(text).toString('base64')}`;
const SKY = 'background:radial-gradient(ellipse at 25% 45%,#2d0a4e 0%,#0d0221 55%,#1a0038 100%)';
const page = (body: string) => `<!doctype html><meta charset="utf-8"><style>
  @font-face{font-family:Syne;src:url(${syne});font-weight:800}
  @font-face{font-family:Stage;src:url(${stage});unicode-range:U+0590-05FF}
  @font-face{font-family:Stage;src:url(${stageLatin});unicode-range:U+0000-00FF}
  *{box-sizing:border-box}body{margin:0;overflow:hidden}
  .word{font-family:Syne;font-weight:800;line-height:1;letter-spacing:-.01em;
    -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .start{background-image:linear-gradient(100deg,#f9a8d4,#ec4899)}
  .end{background-image:linear-gradient(100deg,#a855f7,#fde68a 70%,#fff)}
  </style><body>${body}</body>`;

/** A few fixed stars, the same on every run. */
function stars(count: number, width: number, height: number) {
  let seed = 7;
  const next = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  return Array.from({ length: count }, () => {
    const size = 1 + next() * 2.4;
    return `<i style="position:absolute;left:${next() * width}px;top:${next() * height}px;width:${size}px;height:${size}px;border-radius:50%;background:#fff;opacity:${0.35 + next() * 0.6}"></i>`;
  }).join('');
}

/**
 * The ball on the night sky, filling the square. `ball` is its share of the side: a maskable
 * icon keeps it inside the middle that every Android mask shows (two thirds of the side, for
 * the smallest), so a round or rounded home screen cuts only sky.
 */
const icon = (size: number, ball = 0.76) =>
  page(`<div style="position:relative;width:${size}px;height:${size}px;${SKY};overflow:hidden">
    ${stars(Math.round(size / 12), size, size)}
    <img src="${svg(favicon)}" style="position:absolute;inset:${(size * (1 - ball)) / 2}px;width:${size * ball}px;height:${size * ball}px"></div>`);

/** The arena behind the site's own ball: its beams from the ball in the wordmark, in three lights. */
const BEAMS = ['255,63,164', '123,44,245', '47,107,255'];
const beams = `repeating-conic-gradient(from 8deg at 38% 43%,${BEAMS.map(
  (c, i) =>
    `rgba(${c},0) ${i * 40}deg,rgba(${c},.62) ${i * 40 + 7}deg,rgba(${c},0) ${i * 40 + 14}deg,rgba(${c},0) ${i * 40 + 40}deg`,
).join(',')})`;
const ARENA = `background:radial-gradient(circle at 38% 43%,rgba(7,4,15,0) 0,rgba(7,4,15,.82) 780px),
  radial-gradient(circle at 38% 43%,rgba(255,120,220,.6) 0,rgba(255,63,164,0) 300px),${beams},
  radial-gradient(circle at 0% 20%,rgba(255,63,164,.6),transparent 620px),
  radial-gradient(circle at 100% 45%,rgba(123,44,245,.75),transparent 680px),
  radial-gradient(circle at 45% 105%,rgba(47,107,255,.6),transparent 620px),#07040f`;

const card =
  page(`<div style="position:relative;width:1200px;height:630px;${ARENA};overflow:hidden">
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px">
    <div dir="ltr" style="display:flex;align-items:flex-end;filter:drop-shadow(0 4px 18px rgba(0,0,0,.75))">
      <span class="word start" style="font-size:190px">D</span>
      <img src="${svg(ball)}" style="width:182px;height:182px;margin:0 -6px -18px">
      <span class="word end" style="font-size:190px">uze</span></div>
    <div dir="rtl" style="color:#fff;font-family:Stage;font-size:108px;line-height:1;text-shadow:0 4px 18px rgba(0,0,0,.8)">מי באמת מבין באירוויזיון?</div>
  </div></div>`);

const browser = await chromium.launch();
const shots: [string, string, number, number][] = [
  ['public/apple-touch-icon.png', icon(180), 180, 180],
  ['public/brand/icon-192.png', icon(192), 192, 192],
  ['public/brand/icon-512.png', icon(512), 512, 512],
  ['public/brand/icon-maskable-512.png', icon(512, 0.58), 512, 512],
  ['public/brand/card.jpg', card, 1200, 630],
];
for (const [path, html, width, height] of shots) {
  const tab = await browser.newPage({ viewport: { width, height } });
  await tab.setContent(html);
  await tab.evaluate(() => document.fonts.ready);
  await tab
    .locator('img')
    .first()
    .evaluate((img: HTMLImageElement) => img.decode());
  // The card is a photo-like picture: a JPEG keeps it small enough for chat previews.
  const jpeg = path.endsWith('.jpg');
  await tab.screenshot({
    path: file(path).pathname,
    type: jpeg ? 'jpeg' : 'png',
    quality: jpeg ? 88 : undefined,
  });
  await tab.close();
}
await browser.close();
await writeFile(STAMP, `${drawnFrom()}\n`);
console.log('Brand files written.');
