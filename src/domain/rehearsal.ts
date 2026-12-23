import type { GroupGames, Member } from '../../shared/groups';
import { PIECES } from '../../shared/pieces';
import type { YearView } from '../../shared/years';
import { seeded } from '../stage/random';
import type { Route } from './routes';
import { scorePrediction, standings } from './scoring';

/**
 * A dress rehearsal of the evening (DESIGN.md, section 4): a made-up group with made-up
 * predictions and a made-up result, in the shape the server sends, so that every screen runs
 * as it will. Nothing of it is kept or sent.
 */

/** How the made-up final ends: a clear champion, a point or two between them, or two champions. */
export const ENDINGS = ['clear', 'close', 'tie'] as const;
export type Ending = (typeof ENDINGS)[number];

export interface Plan {
  players: number;
  ending: Ending;
  /** Another number, another evening. */
  seed: number;
}

export const MIN_REHEARSAL = 3;
export const MAX_REHEARSAL = 40;

/** Made-up names, in both languages; a long one and a double one among the first. */
const NAMES: readonly (readonly [string, string])[] = [
  ['דנה', 'Dana'],
  ['יובל', 'Yuval'],
  ['אלכסנדרה', 'Alexandra'],
  ['רוני', 'Roni'],
  ['עומר', 'Omer'],
  ['מאיה', 'Maya'],
  ['שרה־לי', 'Sarah-Lee'],
  ['גיא', 'Guy'],
  ['תמר', 'Tamar'],
  ['אלון', 'Alon'],
  ['ליאור', 'Lior'],
  ['שני', 'Shani'],
  ['נדב', 'Nadav'],
  ['הילה', 'Hila'],
  ['אסף', 'Asaf'],
  ['מור', 'Mor'],
  ['ברק', 'Barak'],
  ['עדן', 'Eden'],
  ['טל', 'Tal'],
  ['רז', 'Raz'],
  ['ענבל', 'Inbal'],
  ['יונתן', 'Yonatan'],
  ['קרן', 'Keren'],
  ['איתמר', 'Itamar'],
  ['שירה', 'Shira'],
  ['נועה', 'Noa'],
  ['דניאל', 'Daniel'],
  ['מיכל', 'Michal'],
  ['אביגיל', 'Avigail'],
  ['ירון', 'Yaron'],
  ['סיון', 'Sivan'],
  ['גל', 'Gal'],
  ['שחר', 'Shahar'],
  ['רינה', 'Rina'],
  ['אייל', 'Eyal'],
  ['הדס', 'Hadas'],
  ['נועם', 'Noam'],
  ['ליהי', 'Lihi'],
  ['עידו', 'Ido'],
  ['יעל', 'Yael'],
];

/** The screens of the evening. Any other page ends the rehearsal: some write to the real group. */
export function isRehearsed(route: Route): boolean {
  switch (route.name) {
    case 'home':
    case 'history':
    case 'player':
      return true;
    case 'final':
      return ['table', 'reveal', 'stats', 'season'].includes(route.view);
    default:
      return false;
  }
}

/** The evening of a plan, in a year the group does not have, among a real final's countries. */
export function rehearse(
  { players, ending, seed }: Plan,
  year: number,
  countries: readonly string[],
  name: string,
): GroupGames {
  const random = seeded(seed);
  const result = [...countries]
    .map((id) => ({ id, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map((c) => c.id);
  const count = Math.min(MAX_REHEARSAL, Math.max(MIN_REHEARSAL, Math.round(players)));
  const members = NAMES.slice(0, count).map(([he, en], i): Member => ({
    id: `sample${String(i).padStart(16, '0')}`,
    name: he,
    nameEn: en,
    role: 'member',
    piece: PIECES[i % PIECES.length] ?? PIECES[0],
  }));
  // Predictions closed long ago: any moment the server would accept will do.
  const closed = Date.UTC(year - 1, 0, 1);
  // Everyone knows the result more or less: from someone who follows it to someone who guesses.
  const predictions = members.map((m) => {
    const far = 5 + random() * 14;
    return { player: m.id, order: blur(result, far, random) };
  });
  stageEnding(predictions, ending, result, random);

  const table = standings(predictions, result, countries);
  // The one watching stands in the middle, so that both ways to look at the table are seen.
  const middle = table[Math.floor(table.length / 2)]?.player;
  const me = members.find((m) => m.id === middle) ?? members[0];
  if (!me) throw new Error('a rehearsal without players');
  const view: YearView = {
    year,
    now: closed,
    info: { hostCountry: null, date: null, runningOrder: [], season: false },
    stages: [
      {
        stage: 'final',
        countries: [...countries],
        lockAt: closed,
        joker: false,
        locked: true,
        done: members.map((m) => m.id),
        entries: predictions.map((p) => ({
          member: p.player,
          entry: { order: p.order, joker: null },
        })),
        result,
      },
    ],
  };
  return { group: { id: 'rehearsal'.padEnd(22, '0'), name, me, members }, years: [view] };
}

/** The result as someone might have guessed it: every country up to `far` places off. */
function blur(result: readonly string[], far: number, random: () => number): string[] {
  return result
    .map((id, i) => ({ id, at: i + (random() * 2 - 1) * far }))
    .sort((a, b) => a.at - b.at)
    .map((c) => c.id);
}

interface Prediction {
  player: string;
  order: string[];
}

/** Moves the first two of the table to where the ending wants them. */
function stageEnding(
  predictions: Prediction[],
  ending: Ending,
  result: readonly string[],
  random: () => number,
) {
  const ranked = predictions
    .map((p) => ({ p, score: scorePrediction(p.player, p.order, result) }))
    .sort((a, b) => b.score.total - a.score.total);
  const [first, second] = ranked;
  if (!first || !second) return;
  // A champion worth the name: well above whoever is next.
  first.p.order = swapTowards(first.p.order, result, random, (s) =>
    Math.max(0, second.score.total + 12 - s.total),
  );
  if (ending === 'clear') return;
  const top = scorePrediction('', first.p.order, result);
  second.p.order = swapTowards(second.p.order, result, random, (s) =>
    ending === 'close'
      ? Math.abs(top.total - 1 - s.total)
      : // Level on all that the table breaks ties by (`standings`).
        Math.abs(top.total - s.total) +
        2 * Math.abs(top.exact - s.exact) +
        2 * Math.abs(top.close - s.close),
  );
}

/** Far more than it takes, so that it always ends. */
const STEPS = 400;

type Score = ReturnType<typeof scorePrediction>;

/** Swaps pairs of countries, each time the one that helps the most, until `miss` is zero. */
function swapTowards(
  start: readonly string[],
  result: readonly string[],
  random: () => number,
  miss: (score: Score) => number,
): string[] {
  let order = [...start];
  let left = miss(scorePrediction('', order, result));
  for (let step = 0; step < STEPS && left > 0; step++) {
    let best = { order, left: Infinity };
    for (let i = 0; i < order.length; i++)
      for (let j = i + 1; j < order.length; j++) {
        const next = swapped(order, i, j);
        const off = miss(scorePrediction('', next, result));
        if (off < best.left) best = { order: next, left: off };
      }
    if (best.left < left) order = best.order;
    // Stuck: a few steps aside, far enough not to slide back, and on from there.
    else
      for (let aside = 0; aside < 4; aside++)
        order = swapped(
          order,
          Math.floor(random() * order.length),
          Math.floor(random() * order.length),
        );
    left = miss(scorePrediction('', order, result));
  }
  return order;
}

function swapped(order: readonly string[], i: number, j: number): string[] {
  const next = [...order];
  const [a, b] = [next[i], next[j]];
  if (a !== undefined && b !== undefined) [next[i], next[j]] = [b, a];
  return next;
}
