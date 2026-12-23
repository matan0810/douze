import { seeded } from './random';

/** One mirror of the ball: its band from the top, and its place around that band. */
export interface Mirror {
  /** The band's edges, in radians from the top of the ball. */
  top: number;
  bottom: number;
  /** How wide it is and where it starts around the ball, in radians. */
  width: number;
  start: number;
  /** Its own shade, 0 to 1, and when it catches the light. */
  shade: number;
  phase: number;
}

export type Point = readonly [x: number, y: number, z: number];

/** The mirrors of a ball of so many bands; the bands near the poles hold fewer. */
export function mirrors(bands: number): Mirror[] {
  const random = seeded(bands);
  const out: Mirror[] = [];
  for (let band = 0; band < bands; band++) {
    const top = (Math.PI * band) / bands;
    const bottom = (Math.PI * (band + 1)) / bands;
    const count = Math.max(4, Math.round(2 * bands * Math.sin((top + bottom) / 2)));
    const width = (2 * Math.PI) / count;
    for (let i = 0; i < count; i++)
      out.push({ top, bottom, width, start: i * width, shade: random(), phase: random() * 6.28 });
  }
  return out;
}

/** The ball leans a little to the viewer, so its crown shows. */
const LEAN = 0.28;
const COS = Math.cos(LEAN);
const SIN = Math.sin(LEAN);

/**
 * Where a place on a unit ball is seen: x to the right, y down, and z towards the viewer
 * (below zero it is on the far side).
 */
export function seen(fromTop: number, around: number): Point {
  const x = Math.sin(fromTop) * Math.cos(around);
  const y = -Math.cos(fromTop);
  const z = Math.sin(fromTop) * Math.sin(around);
  return [x, y * COS + z * SIN, z * COS - y * SIN];
}
