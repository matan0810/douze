import { FONT } from '../styles/font';
import type { Mark } from '../domain/marks';
import type { Piece } from '../domain/pieces';
import { distance, fromHex, mix, scale, WHITE, type Rgb } from './colour';

/**
 * What the ball shows: a colour for every place on its face (`u` across, `v` down, 0 to 1)
 * and the colours its light throws on the room.
 */
export interface Look {
  at: (u: number, v: number) => Rgb;
  lights: readonly [Rgb, ...Rgb[]];
  /** A person's initial is on it: finer mirrors, and calmer light so it stays readable. */
  letter?: boolean;
}

/** What a screen asks the ball to show. */
export type Show =
  | { kind: 'brand' }
  /** A country's flag, by its code. */
  | { kind: 'flag'; code: string }
  /** A player's own ball: their colours and their initial. */
  | { kind: 'player'; mark: Mark };

export function showKey(show: Show): string {
  if (show.kind === 'flag') return `flag:${show.code}`;
  if (show.kind === 'player')
    return `player:${show.mark.initial}:${show.mark.piece}:${show.mark.second ?? ''}`;
  return 'brand';
}

/** The mark's own sweep: pink into violet and blue, with a little gold. */
const SWEEP: readonly Rgb[] = [
  [255, 150, 225],
  [236, 72, 153],
  [150, 80, 255],
  [70, 60, 230],
  [253, 214, 110],
];

export const BRAND: Look = {
  at: (u, v) => {
    const t = Math.max(0, Math.min(SWEEP.length - 1.01, (u * 0.65 + v * 0.6) * 3.6));
    const i = Math.floor(t);
    return mix(SWEEP[i] ?? WHITE, SWEEP[i + 1] ?? WHITE, t - i);
  },
  lights: [
    [255, 63, 164],
    [123, 44, 245],
    [47, 107, 255],
  ],
};

/** The pixels of a small square picture, read by place. */
export interface Picture {
  size: number;
  data: Uint8ClampedArray;
}

export function pixel({ size, data }: Picture, u: number, v: number): Rgb {
  const at = (n: number) => Math.max(0, Math.min(size - 1, Math.floor(n * size)));
  const i = (at(v) * size + at(u)) * 4;
  return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
}

/** Where a flag is asked for its colours: its middle, its edges and a corner. */
const SAMPLES = [
  [0.12, 0.5],
  [0.5, 0.15],
  [0.88, 0.5],
  [0.5, 0.85],
  [0.5, 0.5],
  [0.15, 0.12],
  [0.3, 0.3],
] as const;

/** The two or three colours of a flag that light a room; black throws no light. */
export function flagLights(picture: Picture): [Rgb, ...Rgb[]] {
  const found: Rgb[] = [];
  for (const [u, v] of SAMPLES) {
    const c = pixel(picture, u, v);
    if (Math.max(...c) > 50 && !found.some((f) => distance(f, c) < 70)) found.push(c);
  }
  const [first = WHITE, ...rest] = found;
  return [first, ...rest.slice(0, 2)];
}

export function flagLook(picture: Picture): Look {
  return { at: (u, v) => pixel(picture, u, v), lights: flagLights(picture) };
}

/** A player's colours without the initial: one, or two halves from the ninth player on. */
export function plainLook(first: Rgb, second: Rgb = first): Look {
  return {
    at: (u, v) => {
      const base = u + v > 1.02 ? second : first;
      return mix(base, scale(base, 0.43), Math.min(1, v * 0.92));
    },
    lights: [
      first,
      second === first ? mix(first, WHITE, 0.3) : second,
      mix(first, [60, 20, 220], 0.4),
    ],
  };
}

/** The same with the initial in white, from a picture of it (its red says how white). */
export function letterLook(plain: Look, letter: Picture): Look {
  return {
    at: (u, v) => mix(plain.at(u, v), WHITE, pixel(letter, u, v)[0] / 255),
    lights: plain.lights,
    letter: true,
  };
}

/** A piece's colour, from the design tokens (src/styles/global.css). */
export function pieceRgb(piece: Piece): Rgb {
  return fromHex(getComputedStyle(document.documentElement).getPropertyValue(`--piece-${piece}`));
}

function picture(size: number, draw: (g: CanvasRenderingContext2D) => void): Picture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return { size: 1, data: new Uint8ClampedArray([255, 255, 255, 255]) };
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  draw(g);
  return { size, data: g.getImageData(0, 0, size, size).data };
}

/** Draws an initial in the middle of a circle, by what the letter really covers. */
export function drawInitial(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
) {
  g.font = `900 ${size * (text.length > 1 ? 0.72 : 1)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text);
  g.fillText(text, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

async function flagPicture(code: string): Promise<Look> {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}flags/${code}.png`;
  await image.decode();
  const { width, height } = image;
  // The ball's face is a circle: the middle of the flag, a little wider than high.
  const across = Math.min(width, height * 1.12);
  return flagLook(
    picture(48, (g) => g.drawImage(image, (width - across) / 2, 0, across, height, 0, 0, 48, 48)),
  );
}

async function playerPicture(mark: Mark): Promise<Look> {
  await document.fonts.load(`900 70px ${FONT}`, mark.initial);
  const letter = picture(96, (g) => {
    g.fillStyle = '#fff';
    drawInitial(g, mark.initial, 48, 48, 70);
  });
  return letterLook(playerPlain(mark), letter);
}

export function playerPlain(mark: Mark): Look {
  return plainLook(pieceRgb(mark.piece), mark.second && pieceRgb(mark.second));
}

const looks = new Map<string, Promise<Look>>();

/** The look asked for, made once; a flag that does not load leaves the brand's. */
export function lookFor(show: Show): Promise<Look> {
  if (show.kind === 'brand') return Promise.resolve(BRAND);
  const key = showKey(show);
  const known = looks.get(key);
  if (known) return known;
  const made = (show.kind === 'flag' ? flagPicture(show.code) : playerPicture(show.mark)).catch(
    () => {
      looks.delete(key);
      return BRAND;
    },
  );
  looks.set(key, made);
  return made;
}

/** Gets a picture ready before its turn on the stage. */
export function prepare(show: Show): void {
  void lookFor(show);
}
