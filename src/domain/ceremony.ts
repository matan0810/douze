import type { Game } from './game';
import type { Standing } from './scoring';
import { gameStandings, scoredPlayers } from './stats';

/** From this place on, each country waits for a tap; the places before it tell themselves. */
export const TAPPED = 10;
/** How many people a race can show side by side on a phone. */
const RACE = 4;
/** The places that get a scene of their own. */
const PODIUM = 3;

/**
 * One scene of the reveal (DESIGN.md, section 4). The countries come from the last place to
 * the first and carry the points; the people come after them, and the champion comes last.
 */
export type Scene =
  | { kind: 'intro' }
  | { kind: 'country'; place: number }
  /** The winning country: it closes the points, and nobody's total is shown. */
  | { kind: 'winner' }
  /** Everyone after the third place, together. */
  | { kind: 'rest' }
  /** The dark before the champion. */
  | { kind: 'drum' }
  /** Whoever took a place on the podium; people level on it share the scene. */
  | { kind: 'person'; rank: number; players: string[] }
  | { kind: 'all' };

/** The scenes of a final of `size` countries, in order; none while nobody is scored. */
export function scenes(table: readonly Pick<Standing, 'player' | 'rank'>[], size: number): Scene[] {
  if (!table.length || !size) return [];
  const countries = Array.from({ length: size - 1 }, (_, i) => ({
    kind: 'country' as const,
    place: size - i,
  }));
  const people = [3, 2, 1].flatMap((rank): Scene[] => {
    const players = table.filter((s) => s.rank === rank).map((s) => s.player);
    if (!players.length) return [];
    const scene: Scene = { kind: 'person', rank, players };
    return rank === 1 ? [{ kind: 'drum' }, scene] : [scene];
  });
  return [
    { kind: 'intro' },
    ...countries,
    { kind: 'winner' },
    ...(table.some((s) => s.rank > PODIUM) ? [{ kind: 'rest' as const }] : []),
    ...people,
    { kind: 'all' },
  ];
}

/** Whether the scenes so far have said who took which place: before that, no card may. */
export function told(scene: Scene): boolean {
  return ['rest', 'person', 'all'].includes(scene.kind);
}

export interface Runner {
  player: string;
  /** Where they put the country now on the stage, and what it gave them. */
  predicted: number;
  gained: number;
  exact: boolean;
  joker: boolean;
  /** Their points from the last place up to this one, and where that puts them. */
  total: number;
  rank: number;
}

/**
 * The race as it stands once the country in `place` is told, in the order people have in the
 * group: the final order would give the end away.
 */
export function race(game: Game, place: number): Runner[] {
  const scores = new Map(gameStandings(game).map((s) => [s.player, s]));
  const runners = scoredPlayers(game).flatMap((p) => {
    const rows = scores.get(p.id)?.rows ?? [];
    const row = rows[place - 1];
    if (!row) return [];
    const total = rows.slice(place - 1).reduce((sum, r) => sum + r.points, 0);
    const { predicted, points: gained, off, joker } = row;
    return [{ player: p.id, predicted, gained, exact: off === 0, joker, total }];
  });
  return runners.map((r) => ({
    ...r,
    rank: 1 + runners.filter((other) => other.total > r.total).length,
  }));
}

/**
 * Who of the race is on the stage: everyone in a group of three, in their own places; in a
 * larger one the leaders, best first, and always the person watching.
 */
export function leaders(runners: readonly Runner[], me?: string): Runner[] {
  if (runners.length < RACE) return [...runners];
  return withMe(
    [...runners].sort((a, b) => a.rank - b.rank),
    me,
    RACE,
  );
}

/** The first `max` of a list ordered best first, the person watching always among them. */
export function withMe<T extends { player: string }>(
  rows: readonly T[],
  me: string | undefined,
  max: number,
): T[] {
  const first = rows.slice(0, max);
  const mine = rows.find((r) => r.player === me);
  return mine && !first.includes(mine) ? [...first.slice(0, max - 1), mine] : first;
}

/** The country most people put first, and how many did. */
export function favourite(game: Game): { country: string; count: number } | undefined {
  const count = new Map<string, number>();
  for (const { order } of scoredPlayers(game)) {
    const [first] = order;
    if (first) count.set(first, (count.get(first) ?? 0) + 1);
  }
  const [top] = [...count].sort((a, b) => b[1] - a[1]);
  return top && { country: top[0], count: top[1] };
}
