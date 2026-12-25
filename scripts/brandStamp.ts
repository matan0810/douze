import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Where `brand.ts` notes what it drew the committed pictures from. */
export const STAMP = new URL('./brand.stamp', import.meta.url);

/** The two scripts the pictures come from, as one short sum: a change to either is a redraw. */
export function drawnFrom(): string {
  const sum = createHash('sha256');
  for (const source of ['./ball.ts', './brand.ts'])
    sum.update(readFileSync(new URL(source, import.meta.url)));
  return sum.digest('hex').slice(0, 16);
}
