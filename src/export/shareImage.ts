import { FONT } from '../styles/font';
import type { Mark } from '../domain/marks';
import type { Standing } from '../domain/scoring';
import type { Strings } from '../i18n/strings';
import { css, mix, WHITE, type Rgb } from '../stage/colour';
import { drawInitial, lookFor, pieceRgb, type Look } from '../stage/look';
import { paintBall, paintReflections, paintRoom, type RoomLight } from '../stage/paint';
import { seeded } from '../stage/random';
import { mirrors } from '../stage/sphere';
import { columnsFor, shorten } from './layout';

type Pen = CanvasRenderingContext2D;

interface Input {
  /** What the first one is champion of. */
  over: string;
  table: readonly Standing[];
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
  t: Strings;
  language: string;
}

const WIDTH = 1080;
const EDGE = 80;
const BALL = [WIDTH / 2, 430, 262] as const;
/** Where everyone after the first starts. */
const REST = 1190;
const GAP = 40;

/** The site's own tokens (src/styles/global.css), so the picture keeps the look. */
function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/**
 * The table as a picture for a chat: the champion's own ball lighting the room, their name
 * and points under it, and everyone else after them, in two columns when they are many.
 */
export async function drawShareImage(input: Input): Promise<Blob | null> {
  const { over, table, names, mark, t, language } = input;
  const first = table.filter((s) => s.rank === 1);
  const others = table.slice(first.length);
  const [champion] = first;
  if (!champion) return null;
  const nameOf = (s: Standing) => names.get(s.player) ?? s.player;
  const title = new Intl.ListFormat(language, { type: 'conjunction' }).format(first.map(nameOf));
  await Promise.all([
    document.fonts.load('700 200px Karantina', title),
    document.fonts.load(`900 60px ${FONT}`, title),
    document.fonts.load(`700 40px ${FONT}`, title),
  ]);
  const look = await lookFor(
    first.length === 1 ? { kind: 'player', mark: mark(champion.player) } : { kind: 'brand' },
  );

  const columns = columnsFor(others.length);
  const row = columns === 1 ? 108 : 80;
  const height = REST + Math.ceil(others.length / columns) * row + 110;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const rtl = t.dir === 'rtl';
  g.direction = rtl ? 'rtl' : 'ltr';
  paintScene(g, look, height);
  await drawWordmark(g, WIDTH / 2, 108, 84);

  g.textAlign = 'center';
  g.fillStyle = css(WHITE);
  g.shadowColor = 'rgb(0 0 0 / 80%)';
  g.shadowBlur = 24;
  g.font = `700 44px ${FONT}, sans-serif`;
  g.fillText(over, WIDTH / 2, 790);
  let size = 290;
  g.font = `700 ${size}px Karantina, sans-serif`;
  size = Math.min(size, (size * (WIDTH - 2 * EDGE)) / g.measureText(title).width);
  g.font = `700 ${size}px Karantina, sans-serif`;
  g.fillText(title, WIDTH / 2, 912 + size * 0.33);
  g.font = `900 72px ${FONT}, sans-serif`;
  g.fillStyle = token('--brand-gold', '#ffe66d');
  g.fillText(t.points(champion.total), WIDTH / 2, 1112);
  g.shadowBlur = 0;

  const wide = (WIDTH - 2 * EDGE - GAP * (columns - 1)) / columns;
  const down = Math.ceil(others.length / columns);
  others.forEach((s, i) => {
    const start = EDGE + Math.floor(i / down) * (wide + GAP);
    // x measured from the reading start of its column
    const x = (n: number) => (rtl ? WIDTH - start - n : start + n);
    const middle = REST + (i % down) * row + row / 2;
    const k = columns === 1 ? 1 : 0.82;
    g.fillStyle = css(WHITE, 0.16);
    g.fillRect(Math.min(x(0), x(wide)), middle + row / 2 - 1, wide, 2);
    g.fillStyle = css(WHITE, 0.75);
    g.textAlign = 'center';
    g.font = `900 ${34 * k}px ${FONT}, sans-serif`;
    g.fillText(String(s.rank), x(26 * k), middle + 12 * k);
    drawToken(g, mark(s.player), x(96 * k), middle, 32 * k);
    g.fillStyle = css(WHITE);
    g.textAlign = rtl ? 'left' : 'right';
    g.font = `900 ${50 * k}px ${FONT}, sans-serif`;
    g.fillText(String(s.total), x(wide), middle + 17 * k);
    const left = wide - g.measureText(String(s.total)).width - 160 * k;
    g.textAlign = rtl ? 'right' : 'left';
    g.font = `700 ${42 * k}px ${FONT}, sans-serif`;
    g.fillText(
      shorten(nameOf(s), (text) => g.measureText(text).width <= left),
      x(144 * k),
      middle + 14 * k,
    );
  });

  g.textAlign = 'center';
  g.font = `500 28px ${FONT}, sans-serif`;
  g.fillStyle = css(WHITE, 0.7);
  g.fillText(t.ofMax(champion.max), WIDTH / 2, height - 44);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** The room in the champion's light, the squares it throws, and the ball itself. */
function paintScene(g: Pen, look: Look, height: number) {
  const [one, two = one, three = two] = look.lights;
  const room: RoomLight = {
    width: WIDTH,
    height,
    ball: BALL,
    lights: [one, two, three],
    level: 1,
    boost: 0.3,
    turn: 0.4,
    time: 2,
  };
  paintRoom(g, room);
  const random = seeded(7);
  const squares = Array.from({ length: 70 }, (_, i) => ({
    angle: random() * Math.PI * 2,
    far: random(),
    size: 8 + random() * 14,
    light: i % 3,
    speed: 0.5 + random(),
  }));
  paintReflections(g, squares, room);
  g.globalCompositeOperation = 'source-over';
  paintBall(g, BALL, mirrors(look.letter ? 34 : 21), look, { turn: 0.4, time: 2 });
}

/** A player's token: their colour, or their two in halves, and their initial. */
function drawToken(g: Pen, mark: Mark, x: number, y: number, r: number) {
  const first = pieceRgb(mark.piece);
  const second: Rgb = mark.second ? pieceRgb(mark.second) : first;
  const fill = g.createLinearGradient(x - r, y - r, x + r, y + r);
  fill.addColorStop(0, css(mix(first, WHITE, 0.25)));
  fill.addColorStop(0.5, css(first));
  fill.addColorStop(0.5, css(second));
  fill.addColorStop(1, css(second));
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(WHITE);
  g.save();
  g.shadowColor = 'rgb(0 0 0 / 45%)';
  g.shadowBlur = 6;
  drawInitial(g, mark.initial, x, y, r * 1.1);
  g.restore();
}

/** The Douze wordmark, centred on `x` with its baseline on `y`: D, the ball, uze. */
async function drawWordmark(c: Pen, x: number, y: number, size: number) {
  await document.fonts.load(`800 ${size}px Syne`);
  const ball = new Image();
  ball.src = `${import.meta.env.BASE_URL}brand/ball.svg`;
  await ball.decode().catch(() => undefined);
  c.save();
  c.direction = 'ltr';
  c.textAlign = 'left';
  c.font = `800 ${size}px Syne, sans-serif`;
  const ballSize = size * 0.96;
  const d = c.measureText('D').width;
  const rest = c.measureText('uze').width;
  const total = d + ballSize - size * 0.06 + rest;
  let left = x - total / 2;
  const paint = (text: string, from: string, to: string) => {
    const width = c.measureText(text).width;
    const gradient = c.createLinearGradient(left, 0, left + width, 0);
    gradient.addColorStop(0, from);
    gradient.addColorStop(1, to);
    c.fillStyle = gradient;
    c.fillText(text, left, y);
    left += width;
  };
  paint('D', '#f9a8d4', '#ec4899');
  left -= size * 0.03;
  if (ball.complete && ball.naturalWidth)
    c.drawImage(ball, left, y - ballSize + size * 0.1, ballSize, ballSize);
  left += ballSize - size * 0.03;
  paint('uze', '#a855f7', '#fde68a');
  c.restore();
}
