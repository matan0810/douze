import { css, mix, scale, WHITE, type Rgb } from './colour';
import type { Look } from './look';
import { seen, type Mirror } from './sphere';

type Pen = CanvasRenderingContext2D;

const NIGHT: Rgb = [7, 4, 15];
const TURN = Math.PI * 2;

export interface BallLight {
  /** Where it is in its turn, in radians. */
  turn: number;
  /** Seconds, for the glints. */
  time: number;
  /** The look it is leaving, and how far it is into the new one, 0 to 1. */
  from?: Look | undefined;
  into?: number;
}

/** The mirror ball: every mirror takes its place in the picture, and the light from above. */
export function paintBall(
  g: Pen,
  [x, y, r]: readonly [number, number, number],
  set: readonly Mirror[],
  look: Look,
  { turn, time, from, into = 1 }: BallLight,
) {
  if (r < 2) return;
  g.fillStyle = '#0a0614';
  g.beginPath();
  g.arc(x, y, r, 0, TURN);
  g.fill();
  for (const m of set) {
    const start = m.start + turn;
    const [mx, my, mz] = seen((m.top + m.bottom) / 2, start + m.width / 2);
    if (mz < 0.02) continue;
    // Mirrors turn to the new picture one by one, not all at once.
    const shown = from && into < 1 && m.shade >= into ? from : look;
    let colour = shown.at(0.5 + mx / 2, 0.5 + my / 2);
    const facing = Math.max(0, mx * -0.42 + my * -0.55 + mz * 0.72);
    const white = shown.letter === true && Math.min(...colour) > 200;
    const light = white
      ? 0.82 + facing * 0.3 + (m.shade - 0.5) * 0.1
      : 0.26 + facing * 0.92 + (m.shade - 0.5) * (look.letter ? 0.2 : 0.34);
    colour = scale(mix(colour, [255, 255, 255], 0.055), light);
    const glint =
      Math.pow(Math.max(0, Math.sin(m.phase + turn * 5 + mx * 5 + my * 3)), 14) *
      (0.25 + facing) *
      (look.letter ? 0.45 : 1);
    const shine = Math.pow(Math.max(0, mx * -0.45 + my * -0.55 + mz * 0.7), 26);
    g.fillStyle = css(mix(colour, WHITE, Math.min(0.95, glint * 0.85 + shine * 0.6)));
    const gap = 0.05;
    const top = m.top + gap * (m.bottom - m.top);
    const bottom = m.bottom - gap * (m.bottom - m.top);
    const left = start + gap * m.width;
    const right = start + m.width - gap * m.width;
    const corners = [seen(top, left), seen(top, right), seen(bottom, right), seen(bottom, left)];
    g.beginPath();
    for (const [cx, cy] of corners) g.lineTo(x + cx * r, y + cy * r);
    g.fill();
  }
  sparkles(g, x, y, r, time);
}

/** A few crosses of light on the ball, coming and going. */
function sparkles(g: Pen, x: number, y: number, r: number, time: number) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (r < 40 ? 1 : 4); i++) {
    const a = 2.3 + i * 1.1 + Math.sin(time * 0.3 + i) * 0.2;
    const sx = x - Math.cos(a) * r * 0.62 * (i % 2 ? -0.6 : 1);
    const sy = y - Math.sin(a) * r * 0.6;
    const size = (5 + r * 0.14) * (0.6 + 0.4 * Math.sin(time * 1.7 + i * 2));
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const ray = g.createLinearGradient(
        sx - dx * size,
        sy - dy * size,
        sx + dx * size,
        sy + dy * size,
      );
      ray.addColorStop(0, css(WHITE, 0));
      ray.addColorStop(0.5, css(WHITE, 0.87));
      ray.addColorStop(1, css(WHITE, 0));
      g.fillStyle = ray;
      g.fillRect(
        sx - (dx ? size : 0.9),
        sy - (dy ? size : 0.9),
        dx ? 2 * size : 1.8,
        dy ? 2 * size : 1.8,
      );
    }
  }
  g.restore();
}

function halo(g: Pen, x: number, y: number, from: number, to: number, colour: Rgb, alpha: number) {
  const light = g.createRadialGradient(x, y, from, x, y, to);
  light.addColorStop(0, css(colour, alpha));
  light.addColorStop(1, css(colour, 0));
  g.fillStyle = light;
}

export interface RoomLight {
  width: number;
  height: number;
  ball: readonly [number, number, number];
  lights: readonly [Rgb, Rgb, Rgb];
  /** 0 a dark room, 1 the ball in full light. */
  level: number;
  /** Extra light for a moment, when the ball changes or is touched. */
  boost: number;
  turn: number;
  time: number;
}

/** The arena: light pouring in from three sides, the ball's beams and its glow. */
export function paintRoom(g: Pen, room: RoomLight) {
  const { width, height, lights, level, boost, turn, time } = room;
  const [x, y, r] = room.ball;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = css(NIGHT);
  g.fillRect(0, 0, width, height);
  g.globalCompositeOperation = 'lighter';
  const reach = Math.max(width, height * 0.5);
  const sides = [
    [0, 0.25, lights[0]],
    [1, 0.45, lights[1]],
    [0.45, 1.02, lights[2]],
  ] as const;
  for (const [sx, sy, colour] of sides) {
    halo(g, sx * width, sy * height, 0, reach, colour, 0.5 * level);
    g.fillRect(0, 0, width, height);
  }
  const long = Math.max(width, height) * 1.1;
  const strength = (0.3 + boost * 0.35) * level;
  for (let i = 0; i < 9; i++) {
    const a = time * 0.12 + turn * 0.5 + (i * TURN) / 9;
    halo(g, x, y, r * 0.8, long, lights[i % 3] ?? WHITE, strength);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a - 0.075) * long, y + Math.sin(a - 0.075) * long);
    g.lineTo(x + Math.cos(a + 0.075) * long, y + Math.sin(a + 0.075) * long);
    g.fill();
  }
  halo(g, x, y, r * 0.9, r * 1.55, lights[1], 0.55 * level);
  g.fillRect(0, 0, width, height);
  // The foot of the screen stays dark, where the words and the tabs are.
  g.globalCompositeOperation = 'source-over';
  const foot = g.createLinearGradient(0, height * 0.55, 0, height);
  foot.addColorStop(0, css(NIGHT, 0));
  foot.addColorStop(1, css(NIGHT, 0.8));
  g.fillStyle = foot;
  g.fillRect(0, height * 0.55, width, height * 0.45);
}

/** One square of light the ball throws on the walls. */
export interface Reflection {
  angle: number;
  far: number;
  size: number;
  light: number;
  speed: number;
}

export function paintReflections(g: Pen, list: readonly Reflection[], room: RoomLight) {
  const { width, height, lights, level, time } = room;
  const [x, y, r] = room.ball;
  for (const s of list) {
    const a = s.angle + time * 0.1 * s.speed;
    const d = r * 1.05 + s.far * Math.max(width, height) * 0.85;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d * 0.95;
    if (px < -20 || px > width + 20 || py < -20 || py > height + 20) continue;
    const long = s.size * (0.6 + d / Math.max(width, height));
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.fillStyle = css(
      mix(lights[s.light % 3] ?? WHITE, WHITE, 0.35),
      (0.2 + 0.3 * Math.abs(Math.sin(time * 0.7 * s.speed + s.angle))) * level,
    );
    g.fillRect(-long / 2, -s.size / 2, long, s.size * 0.8);
    g.restore();
  }
}

/** The rays that grow from the ball while the champion's light is held on. */
export function paintRays(g: Pen, room: RoomLight, charge: number) {
  if (charge < 0.03) return;
  const [x, y, r] = room.ball;
  const long = r * (1.3 + charge * 3.4);
  for (let i = 0; i < 14; i++) {
    const a = (i * TURN) / 14 + room.time * 0.8;
    halo(g, x, y, r, long, [255, 240, 170], charge * 0.9);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a - 0.09) * long, y + Math.sin(a - 0.09) * long);
    g.lineTo(x + Math.cos(a + 0.09) * long, y + Math.sin(a + 0.09) * long);
    g.fill();
  }
}

/** One paper of the confetti: its place and speed in shares of the screen. */
export interface Confetto {
  x: number;
  y: number;
  size: number;
  speed: number;
  angle: number;
  colour: number;
}

export function paintConfetti(
  g: Pen,
  list: readonly Confetto[],
  colours: readonly Rgb[],
  width: number,
  height: number,
  time: number,
) {
  for (const c of list) {
    g.save();
    g.translate(
      c.x * width + Math.sin(time * 1.3 + c.angle) * 16,
      ((c.y + time * c.speed) % 1.1) * height - 20,
    );
    g.rotate(time * 12 * c.speed + c.angle);
    g.scale(1, Math.cos(time * 3 + c.angle));
    g.fillStyle = css(colours[c.colour % colours.length] ?? WHITE);
    g.fillRect(-c.size / 2, -c.size / 2, c.size, c.size);
    g.restore();
  }
}
