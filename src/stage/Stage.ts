import { css, mix, WHITE, type Rgb } from './colour';
import { BRAND, lookFor, showKey, type Look, type Show } from './look';
import {
  paintBall,
  paintConfetti,
  paintRays,
  paintReflections,
  paintRoom,
  type Confetto,
  type Reflection,
  type RoomLight,
} from './paint';
import { seeded } from './random';
import { mirrors } from './sphere';

/** The room is soft light: a smaller picture, stretched, is as good and far cheaper. */
const ROOM_SCALE = 0.4;
/** Frames apart, in ms, while the ball only turns; anything a hand moves gets every frame. */
const CALM = 30;
/** How much light is left on the screens without the ball. */
const AWAY = 0.5;

/** The light of a hit and of a champion. */
export const GOLD: Rgb = [255, 230, 109];

const PLAIN = mirrors(21);
const LETTER = mirrors(34);
const SMALL = mirrors(13);

const random = seeded(2026);
const REFLECTIONS: Reflection[] = Array.from({ length: 46 }, () => ({
  angle: random() * 6.28,
  far: random(),
  size: 5 + random() * 13,
  light: Math.floor(random() * 3),
  speed: 0.3 + random(),
}));

const CONFETTI: Confetto[] = Array.from({ length: 90 }, (_, i) => ({
  x: random(),
  y: random(),
  size: 5 + random() * 8,
  speed: 0.05 + random() * 0.08,
  angle: random() * 6.28,
  colour: i,
}));

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  angle: number;
  colour: Rgb;
}

interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Canvases {
  room: HTMLCanvasElement;
  ball: HTMLCanvasElement;
  /** Over everything, for the ball while a finger pulls it down the screen. */
  front: HTMLCanvasElement;
}

/** A small ball somewhere on the page, drawn along with the stage. */
export type Small = (time: number, turn: number) => void;

/**
 * The stage behind every page: one mirror ball in a room it lights. A screen gives the ball a
 * place (an element of the page, so the layout stays the page's) and something to show; with
 * neither, the ball leaves and the room dims behind the words.
 */
export class Stage {
  private canvases: Canvases | undefined;
  private slot: HTMLElement | undefined;
  private look: Look = BRAND;
  private from: Look | undefined;
  private key = 'brand';
  private into = 1;
  private at: Circle = { x: 0, y: -400, r: 100 };
  /** How far the ball still is from its place: what is left of the way after a change. */
  private lag: Circle = { x: 0, y: 0, r: 0 };
  private fresh = true;
  private level = AWAY;
  private boost = 0;
  /** The light a scene asked for, in place of what the ball gives by itself. */
  private light: number | undefined;
  private charge = 0;
  private flashing = 0;
  private confetti: readonly Rgb[] = [];
  private turn = 0;
  private speed = 0;
  private held = false;
  private pulled: Circle | undefined;
  private sparks: Spark[] = [];
  private smalls = new Set<Small>();
  private frame = 0;
  private last = 0;
  private time = 0;
  private odd = false;
  private painted = '';
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');

  attach(canvases: Canvases): () => void {
    this.canvases = canvases;
    const wake = () => {
      this.painted = '';
      this.wake();
    };
    window.addEventListener('resize', wake);
    window.addEventListener('scroll', wake, { passive: true });
    this.still.addEventListener('change', wake);
    // The page can move the ball's place with no scroll and no resize, as when more of it loads.
    const page = new ResizeObserver(wake);
    page.observe(document.body);
    wake();
    return () => {
      window.removeEventListener('resize', wake);
      window.removeEventListener('scroll', wake);
      this.still.removeEventListener('change', wake);
      page.disconnect();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.canvases = undefined;
    };
  }

  /** Gives the ball a place on the page, until the returned call takes it back. */
  place(slot: HTMLElement): () => void {
    this.travel(() => {
      this.slot = slot;
    });
    return () => {
      if (this.slot === slot)
        this.travel(() => {
          this.slot = undefined;
        });
    };
  }

  show(show: Show): void {
    const key = showKey(show);
    if (key === this.key) return;
    this.key = key;
    void lookFor(show).then((look) => {
      // Only the last thing asked for is shown: an older picture may come late.
      if (this.key !== key) return;
      this.from = this.look;
      this.look = look;
      this.into = 0;
      this.boost = 1;
      // What was painted while the picture was on its way still showed the old one.
      this.painted = '';
      this.wake();
    });
  }

  addSmall(small: Small): () => void {
    this.smalls.add(small);
    this.painted = '';
    this.wake();
    return () => this.smalls.delete(small);
  }

  /** The finger is on the ball: it turns only as it is turned. */
  hold(held: boolean): void {
    this.held = held;
    this.wake();
  }

  /** Turns the ball by a movement across the screen, in pixels. */
  spin(dx: number): void {
    this.speed = (-dx / Math.max(40, this.at.r)) * 0.9;
    this.wake();
  }

  /** A touch: the ball jumps on, and throws off a handful of mirrors. */
  tap(x: number, y: number): void {
    if (this.still.matches) return;
    this.speed += 0.09;
    this.boost = 1;
    this.burst(x, y, 30, this.look.lights[0]);
  }

  /** The ball itself, cheered: it spins up and throws mirrors, wherever it is. */
  cheer(count = 24): void {
    if (this.still.matches) return;
    this.speed += 0.03;
    this.boost = 1;
    this.burst(this.at.x, this.at.y, count, GOLD);
  }

  /** A handful of mirrors thrown from a place on the screen. */
  burst(x: number, y: number, count: number, colour: Rgb = GOLD): void {
    if (this.still.matches) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 6.28;
      const v = 2 + Math.random() * 7;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 2,
        size: 3 + Math.random() * 7,
        life: 1,
        angle,
        colour,
      });
    }
    this.wake();
  }

  /** The light of a scene, 0 to 1; undefined gives it back to the ball. */
  dim(light: number | undefined): void {
    this.light = light;
    this.painted = '';
    this.wake();
  }

  /** The dark before the champion: the ball swells and its rays grow, 0 to 1. */
  setCharge(charge: number): void {
    this.charge = charge;
    this.wake();
  }

  /** One flash of light, as the champion is shown. */
  flash(): void {
    if (this.still.matches) return;
    this.flashing = 0.9;
    this.boost = 1.4;
    this.wake();
  }

  /** Confetti in these colours, falling until it is given none. */
  celebrate(colours: readonly Rgb[]): void {
    this.confetti = colours;
    this.wake();
  }

  /** The ball leaves its place and follows the finger; `r` is its size on the way. */
  pull(x: number, y: number, share: number): void {
    const r = this.home().r * (1 - share * 0.72);
    this.pulled = { x, y, r };
    this.wake();
  }

  /** The finger let go: from here the ball goes back to its place. */
  release(): void {
    const { pulled } = this;
    if (!pulled) return;
    this.pulled = undefined;
    const home = this.home();
    this.lag = { x: pulled.x - home.x, y: pulled.y - home.y, r: pulled.r - home.r };
    this.wake();
  }

  /** Changes the ball's place, and lets it travel there from where it is. */
  private travel(change: () => void) {
    const before = this.at;
    change();
    if (this.fresh && this.slot) {
      this.lag = { x: 0, y: 0, r: 0 };
      this.fresh = false;
    } else {
      const home = this.home();
      this.lag = { x: before.x - home.x, y: before.y - home.y, r: before.r - home.r };
    }
    this.painted = '';
    this.wake();
  }

  /** Where the ball belongs now: its place on the page, or above the screen when it has none. */
  private home(): Circle {
    const box = this.slot?.getBoundingClientRect();
    if (box?.width)
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: box.width / 2 };
    const r = Math.min(window.innerWidth, 520) * 0.4;
    return { x: window.innerWidth / 2, y: -r * 1.6, r };
  }

  private wake() {
    if (!this.frame && this.canvases) this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (!this.canvases) return;
    const moving =
      this.held ||
      this.pulled !== undefined ||
      this.sparks.length > 0 ||
      this.confetti.length > 0 ||
      this.charge > 0 ||
      this.flashing > 0.02 ||
      this.boost > 0.05 ||
      this.into < 1 ||
      Math.abs(this.speed) > 0.002 ||
      Math.hypot(this.lag.x, this.lag.y, this.lag.r) > 0.5;
    const passed = now - this.last;
    if (!moving && !this.still.matches && passed < CALM && this.painted) {
      this.wake();
      return;
    }
    this.last = now;
    // A step is measured against 60 frames a second; after a pause it is one frame, not a leap.
    const step = Math.min(3, Math.max(0.2, passed / 16.7));
    if (this.still.matches) this.settle();
    else this.move(step);
    this.paint(this.canvases);
    // With no ball to turn, the room rests until something changes.
    if (moving || (!this.still.matches && (this.slot || this.smalls.size))) this.wake();
  };

  /** Reduced motion: everything is where it belongs, at once. */
  private settle() {
    this.time = 3;
    this.into = 1;
    this.boost = 0;
    this.flashing = 0;
    this.speed = 0;
    this.lag = { x: 0, y: 0, r: 0 };
    this.level = this.wanted();
  }

  private move(step: number) {
    const keep = (share: number) => Math.pow(share, step);
    this.time += step / 60;
    this.into = Math.min(1, this.into + 0.045 * step);
    this.boost = Math.max(this.boost * keep(0.95), this.charge * 0.7);
    this.flashing *= keep(0.93);
    if (!this.held) this.speed *= keep(0.965);
    this.turn += (0.22 / 60 + this.speed + this.boost * 0.012) * step;
    const left = keep(0.88);
    this.lag = { x: this.lag.x * left, y: this.lag.y * left, r: this.lag.r * left };
    this.level += (this.wanted() - this.level) * (1 - keep(0.9));
    for (const s of this.sparks) {
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.vy += 0.22 * step;
      s.life -= 0.02 * step;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  /** Full light with the ball on the screen, less as the page scrolls it away. */
  private wanted(): number {
    if (this.light !== undefined) return this.light + this.charge * 1.1;
    if (!this.slot) return AWAY;
    const { y, r } = this.home();
    const showing = Math.max(0, Math.min(1, (y + r) / (r * 1.4)));
    return AWAY + (1 - AWAY) * showing;
  }

  private paint({ room, ball, front }: Canvases) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const home = this.home();
    this.at = {
      x: home.x + this.lag.x,
      y: home.y + this.lag.y,
      r: Math.max(0, home.r + this.lag.r),
    };
    const { x, y, r: size } = this.pulled ?? this.at;
    const r = size * (1 + this.charge * 0.12);
    if (this.still.matches) {
      const now = [this.key, this.look === BRAND, width, height, x, y, r, this.level].join();
      if (now === this.painted) return;
      this.painted = now;
    } else this.painted = 'moving';
    const from = this.from ?? this.look;
    const light = (i: number) => {
      const of = (look: Look) => look.lights[i % look.lights.length] ?? look.lights[0];
      return mix(of(from), of(this.look), this.into);
    };
    const scene: RoomLight = {
      width,
      height,
      ball: [x, y, r],
      lights: [light(0), light(1), light(2)],
      level: this.level,
      boost: this.boost,
      turn: this.turn,
      time: this.time,
    };
    const roomPen = sized(room, width, height, ROOM_SCALE);
    if (roomPen) paintRoom(roomPen, scene);
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    const pen = sized(ball, width, height, sharp);
    if (!pen) return;
    pen.clearRect(0, 0, width, height);
    paintReflections(pen, REFLECTIONS, scene);
    paintRays(pen, scene, this.charge);
    const turning = { turn: this.turn, time: this.time, from: this.from, into: this.into };
    const set = this.look.letter ? LETTER : r < 60 ? SMALL : PLAIN;
    front.hidden = !this.pulled;
    const over = this.pulled && sized(front, width, height, sharp);
    if (over) {
      over.clearRect(0, 0, width, height);
      paintBall(over, [x, y, r], set, this.look, turning);
    } else if (y + r > -20) paintBall(pen, [x, y, r], set, this.look, turning);
    for (const s of this.sparks) {
      pen.save();
      pen.translate(s.x, s.y);
      pen.rotate(s.angle + s.life * 8);
      pen.fillStyle = css(mix(s.colour, WHITE, 0.2), s.life);
      pen.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.8);
      pen.restore();
    }
    if (this.confetti.length && !this.still.matches)
      paintConfetti(pen, CONFETTI, this.confetti, width, height, this.time);
    if (this.flashing > 0.02) {
      pen.fillStyle = css(WHITE, this.flashing);
      pen.fillRect(0, 0, width, height);
    }
    // The small balls turn slowly: every other picture is enough for them.
    this.odd = !this.odd;
    if (this.odd || this.still.matches)
      for (const small of this.smalls) small(this.time, this.turn);
  }
}

/** The canvas at the size it is shown, with a pen that draws in page pixels. */
export function sized(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  sharp: number,
): CanvasRenderingContext2D | undefined {
  const w = Math.round(width * sharp);
  const h = Math.round(height * sharp);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pen = canvas.getContext('2d') ?? undefined;
  pen?.setTransform(sharp, 0, 0, sharp, 0, 0);
  return pen;
}
