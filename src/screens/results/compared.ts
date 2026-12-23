import type { Standing } from '../../domain/scoring';

/** How many people fit beside the countries on a phone. */
const BESIDE = 3;

/**
 * Who stands beside the real order: everyone in a group of three; in a larger one me, the
 * champion and whoever was chosen, or else the next in line.
 */
export function compared(
  table: readonly Standing[],
  me: string | undefined,
  chosen: string | undefined,
): Standing[] {
  if (table.length <= BESIDE) return [...table];
  const find = (id: string | undefined) => table.find((s) => s.player === id);
  const wanted = [find(me), table[0], find(chosen), ...table.slice(1)];
  return [...new Set(wanted.filter((s) => s !== undefined))].slice(0, BESIDE);
}
