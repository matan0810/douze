import { ALMOST } from './badges';
import type { Game } from './game';
import type { Standing } from './scoring';
import { gameStandings } from './stats';

/**
 * A good word about a player's prediction. Everyone gets one (DESIGN.md, section 4): first
 * what nobody else did, and when there is no such thing, their own best call.
 */
export type Praise =
  /** So few points behind the champion. */
  | { kind: 'gap'; points: number }
  | { kind: 'mostExact'; count: number }
  /** The most of the real top ten in their own top ten. */
  | { kind: 'mostTop'; count: number }
  | { kind: 'nearestWinner' }
  /** The most points from the foot of the table. */
  | { kind: 'bestTail' }
  | { kind: 'nearestIsrael' }
  /** The only exact place on a country. */
  | { kind: 'onlyExact'; country: string }
  | { kind: 'exact'; count: number }
  | { kind: 'top'; count: number }
  | { kind: 'share'; percent: number };

const MOST = 2;
const TOP = 10;
const TAIL = 8;

export function praises(game: Game): Map<string, Praise[]> {
  const table = gameStandings(game);
  return new Map(table.map((s) => [s.player, praiseFor(s, table).slice(0, MOST)]));
}

function praiseFor(mine: Standing, table: readonly Standing[]): Praise[] {
  const others = table.filter((s) => s !== mine);
  /** Whether nobody else reached as much; with nobody else there is no one to beat. */
  const alone = (value: (s: Standing) => number) =>
    others.length > 0 && others.every((s) => value(s) < value(mine));
  const size = mine.rows.length;
  const exact = mine.rows.filter((r) => r.off === 0).map((r) => r.country);
  const inTop = topHits(mine);
  const out: Praise[] = [];

  const gap = (table[0]?.total ?? 0) - mine.total;
  if (mine.rank === 2 && gap > 0 && gap <= ALMOST) out.push({ kind: 'gap', points: gap });
  if (alone((s) => s.exact)) out.push({ kind: 'mostExact', count: mine.exact });
  if (size > TOP && alone(topHits)) out.push({ kind: 'mostTop', count: inTop });
  if (alone((s) => -(s.rows[0]?.predicted ?? size))) out.push({ kind: 'nearestWinner' });
  if (size >= TAIL * 2 && alone(tailPoints)) out.push({ kind: 'bestTail' });
  if (alone((s) => -(israelOff(s) ?? 0))) out.push({ kind: 'nearestIsrael' });
  if (others.length > 1) {
    const only = exact.find((country) =>
      others.every((s) => s.rows.some((r) => r.country === country && r.off > 0)),
    );
    if (only) out.push({ kind: 'onlyExact', country: only });
  }
  if (out.length) return out;
  if (exact.length) return [{ kind: 'exact', count: exact.length }];
  if (size > TOP && inTop) return [{ kind: 'top', count: inTop }];
  return [{ kind: 'share', percent: Math.round(mine.share * 100) }];
}

const topHits = (s: Standing) => s.rows.filter((r) => r.actual <= TOP && r.predicted <= TOP).length;
/** Without the joker, which is a choice and not a prediction. */
const tailPoints = (s: Standing) => s.rows.slice(-TAIL).reduce((sum, r) => sum + r.base, 0);
const israelOff = (s: Standing) => s.rows.find((r) => r.country === 'israel')?.off;
