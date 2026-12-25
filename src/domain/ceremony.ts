import type { Game } from './game';
import type { Standing } from './scoring';
import { gameStandings, scoredPlayers } from './stats';

/** The places everyone waits for: each of them stands longer on the stage. */
export const TOP = 10;
/** The points stop being told before the last countries: at most this many, and a fifth of all. */
const SEALED = 5;
/** How many people a race can show side by side on a phone. */
const RACE = 4;

/**
 * One scene of the reveal (DESIGN.md, section 4). The countries come from the last place to
 * the first and carry the points; the people come after them, and the champion comes last.
 */
export type Scene =
  | { kind: 'intro' }
  | { kind: 'country'; place: number }
  /** The winning country: it closes the points, and nobody's total is shown. */
  | { kind: 'winner' }
  /** The dark before the champion, with whoever can still be it, in the order of the group. */
  | { kind: 'drum'; players: string[] }
  /** Whoever took a place on the podium; people level on it share the scene. */
  | { kind: 'person'; rank: number; players: string[] }
  | { kind: 'all' };

/**
 * The scenes of a final of `size` countries, in order; none while nobody is scored. Nobody
 * else's place is told before the champion: who is missing would tell who is still in. `group`
 * is the players in the group's own order, which gives nothing away.
 */
export function scenes(
  table: readonly Pick<Standing, 'player' | 'rank'>[],
  size: number,
  group: readonly string[] = [],
): Scene[] {
  if (!table.length || !size) return [];
  const countries = Array.from({ length: size - 1 }, (_, i) => ({
    kind: 'country' as const,
    place: size - i,
  }));
  const at = (...ranks: number[]) =>
    table.filter((s) => ranks.includes(s.rank)).map((s) => s.player);
  const last = at(1, 2).sort((a, b) => group.indexOf(a) - group.indexOf(b));
  const third = at(3);
  return [
    { kind: 'intro' },
    ...countries,
    { kind: 'winner' },
    ...(third.length ? [{ kind: 'person' as const, rank: 3, players: third }] : []),
    { kind: 'drum', players: last },
    { kind: 'person', rank: 1, players: at(1) },
    { kind: 'all' },
  ];
}

/** Whether the scenes so far have said who took which place: before that, no card may. */
export function told(scene: Scene): boolean {
  return scene.kind === 'person' || scene.kind === 'all';
}

/**
 * The first place whose country no longer tells anyone's points, in a final of `size`
 * countries: from here to the winner only the guesses are shown, so the end stays open.
 */
export function sealedFrom(size: number): number {
  return Math.min(SEALED, Math.floor(size / SEALED));
}

/**
 * How long a scene stands before the next one comes by itself, in ms; undefined for one that
 * waits for a person: the opening, the dark before the champion, and all that follows it.
 */
export function dwell(scene: Scene): number | undefined {
  if (scene.kind === 'winner') return 8000;
  if (scene.kind === 'person') return scene.rank === 1 ? undefined : 9000;
  if (scene.kind !== 'country') return undefined;
  const { place } = scene;
  if (place > TOP) return 1200;
  if (place > 5) return 3500;
  if (place > 3) return 4500;
  return place === 3 ? 5500 : 6500;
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

/**
 * How high everyone on the stage stands at each place until the points are sealed, 0 to 1. The
 * lead shows as it is, in points, and yet nobody ever goes down: when someone comes closer to
 * the others than before, the floor under everyone rises by as much.
 */
export function climb(game: Game, me?: string): ReadonlyMap<number, ReadonlyMap<string, number>> {
  const size = game.result?.length ?? 0;
  const steps: { place: number; high: Map<string, number> }[] = [];
  let floor = 0;
  let before = new Map<string, number>();
  for (let place = size; place > sealedFrom(size); place--) {
    const shown = leaders(race(game, place), me);
    const low = Math.min(...shown.map((r) => r.total));
    const lead = new Map(shown.map((r) => [r.player, r.total - low]));
    floor += Math.max(0, ...[...lead].map(([id, now]) => (before.get(id) ?? now) - now));
    const under = floor;
    steps.push({ place, high: new Map([...lead].map(([id, now]) => [id, under + now])) });
    before = lead;
  }
  const top = Math.max(1, ...steps.flatMap((s) => [...s.high.values()]));
  return new Map(
    steps.map((s) => [s.place, new Map([...s.high].map(([id, h]) => [id, h / top]))] as const),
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
