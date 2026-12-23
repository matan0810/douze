import { PIECES, type Piece } from './pieces';

/**
 * How a person is told apart at a glance, in a group of any size: an initial and a colour.
 * From the ninth person on colours come round again, so a second colour joins the first;
 * people who share an initial are written with two letters.
 */
export interface Mark {
  initial: string;
  piece: Piece;
  second?: Piece;
}

/** Someone the group no longer knows. */
export const UNKNOWN: Mark = { initial: '?', piece: 'violet' };

/** Everyone's mark, by id, in the order they joined. */
export function marksOf(
  people: readonly { id: string; name: string; piece: Piece }[],
): Map<string, Mark> {
  const letters = people.map((p) => [...p.name.trim().toUpperCase()].filter((c) => c !== ' '));
  const count = new Map<string, number>();
  for (const [first = ''] of letters) count.set(first, (count.get(first) ?? 0) + 1);
  const worn = new Map<Piece, number>();
  return new Map(
    people.map(({ id, piece }, i) => {
      const [first = '?', next = ''] = letters[i] ?? [];
      const initial = (count.get(first) ?? 0) > 1 ? first + next : first;
      const before = worn.get(piece) ?? 0;
      worn.set(piece, before + 1);
      const second = secondOf(piece, before);
      return [id, second ? { initial, piece, second } : { initial, piece }];
    }),
  );
}

/** The other colour of whoever comes to a piece already worn: an odd step away, never its own. */
function secondOf(piece: Piece, before: number): Piece | undefined {
  if (!before) return undefined;
  return PIECES[(PIECES.indexOf(piece) + 1 + before * 2) % PIECES.length];
}
