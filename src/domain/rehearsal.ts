import type { GroupGames, Member } from '../../shared/groups';
import { PIECES } from '../../shared/pieces';
import {
  isCompleteEntry,
  qualifierCount,
  STAGES,
  type Entry,
  type SemiEntry,
  type Stage,
  type StageView,
  type YearView,
} from '../../shared/years';
import { seeded } from '../stage/random';
import type { Route } from './routes';
import { scorePrediction, standings } from './scoring';

/**
 * A dress rehearsal of the whole year (DESIGN.md, section 4): a made-up group with made-up
 * predictions and made-up results, from the open semis to the ceremony, in the shape the server
 * sends, so that every screen runs as it will. Nothing of it is kept or sent.
 */

/** The moments of the year, one after the other; without the semis it starts at the final. */
export const STEPS = ['semis', 'semisClosed', 'final', 'finalClosed', 'over'] as const;
export type Step = (typeof STEPS)[number];

/** The made-up group's id, in the shape of a real one. */
export const REHEARSAL_ID = 'rehearsal'.padEnd(22, '0');

/** How the made-up final ends: a clear champion, a point or two between them, or two champions. */
export const ENDINGS = ['clear', 'close', 'tie'] as const;
export type Ending = (typeof ENDINGS)[number];

export interface Plan {
  players: number;
  ending: Ending;
  semis: boolean;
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

/** The screens of the year. Any other page ends the rehearsal: some write to the real group. */
export function isRehearsed(route: Route): boolean {
  switch (route.name) {
    case 'home':
    case 'mine':
    case 'history':
    case 'player':
    case 'final':
      return true;
    case 'groupYear':
      return route.id === REHEARSAL_ID;
    default:
      return false;
  }
}

/** The countries of a year: who is in each semi, and who goes straight to the final. */
export interface Field {
  semis: readonly (readonly string[])[];
  straight: readonly string[];
}

interface Act {
  stage: Stage;
  countries: string[];
  result: string[];
  entries: ReadonlyMap<string, Entry>;
}

/** A whole made-up year, its end included; `groupAt` tells it a step at a time. */
export interface Evening {
  year: number;
  group: GroupGames['group'];
  acts: Act[];
}

/** The year of a plan, one the group does not have, among a real year's countries. */
export function rehearse(
  { players, ending, semis, seed }: Plan,
  year: number,
  field: Field,
  name: string,
): Evening {
  const random = seeded(seed);
  const count = Math.min(MAX_REHEARSAL, Math.max(MIN_REHEARSAL, Math.round(players)));
  const members = NAMES.slice(0, count).map(([he, en], i): Member => ({
    id: `sample${String(i).padStart(16, '0')}`,
    name: he,
    nameEn: en,
    role: 'member',
    piece: PIECES[i % PIECES.length] ?? PIECES[0],
  }));
  const first = (['semi-1', 'semi-2'] as const).flatMap((stage, i): Act[] => {
    const countries = field.semis[i];
    if (!countries) return [];
    const n = qualifierCount(countries);
    const result = shuffled(countries, random).slice(0, n);
    const entries = members.map((m) => [m.id, semiGuess(countries, result, random)] as const);
    return [{ stage, countries: [...countries], result, entries: new Map(entries) }];
  });
  // Whoever qualified is in the final, with those who go straight to it.
  const countries = [...field.straight, ...first.flatMap((s) => s.result)];
  const result = shuffled(countries, random);
  // Everyone knows the result more or less: from someone who follows it to someone who guesses.
  const guesses = () =>
    members.map((m) => {
      const far = 5 + random() * 14;
      return { player: m.id, order: blur(result, far, random) };
    });
  // A few draws cannot be brought to a tie: then everyone guesses again.
  let predictions = guesses();
  for (let i = 1; !stageEnding(predictions, ending, result, random) && i < DRAWS; i++)
    predictions = guesses();

  const table = standings(predictions, result, countries);
  // The one watching stands in the middle, so that both ways to look at the table are seen.
  const middle = table[Math.floor(table.length / 2)]?.player;
  const me = members.find((m) => m.id === middle) ?? members[0];
  if (!me) throw new Error('a rehearsal without players');
  const final: Act = {
    stage: 'final',
    countries,
    result,
    entries: new Map(predictions.map((p) => [p.player, { order: p.order, joker: null }])),
  };
  return {
    year,
    group: { id: REHEARSAL_ID, name, me, members },
    acts: [final, ...(semis ? first : [])],
  };
}

/** Far more than it takes, so that it always ends. */
const DRAWS = 10;

const DAY = 24 * 60 * 60 * 1000;

/**
 * The group as the server would send it at a step: an open stage shows only one's own
 * prediction, a closed one everyone's. `mine` is what the one watching predicted; a stage they
 * left out closes with a sample of theirs, so that they are in every table.
 */
export function groupAt(
  { year, group, acts }: Evening,
  step: Step,
  mine: ReadonlyMap<Stage, Entry>,
  now: number,
): GroupGames {
  const at = STEPS.indexOf(step);
  const stages = acts.flatMap(({ stage, countries, result, entries }): StageView[] => {
    // The step at which the stage opens; it closes at the next, and its result comes after that.
    const opens = stage === 'final' ? 2 : 0;
    if (at < opens) return [];
    const locked = at > opens;
    const own = mine.get(stage) ?? (locked ? entries.get(group.me.id) : undefined);
    const all = new Map(entries);
    if (own) all.set(group.me.id, own);
    const finished = (id: string) => {
      const entry = id === group.me.id ? own : all.get(id);
      return !!entry && isCompleteEntry(entry, countries);
    };
    return [
      {
        stage,
        countries,
        lockAt: locked ? now - DAY : now + DAY,
        joker: false,
        locked,
        done: group.members.map((m) => m.id).filter(finished),
        entries: [...all].flatMap(([member, entry]) =>
          locked || (own && member === group.me.id) ? [{ member, entry }] : [],
        ),
        result: at > opens + 1 ? result : null,
      },
    ];
  });
  const view: YearView = {
    year,
    now,
    info: { hostCountry: null, date: null, runningOrder: [], season: acts.length > 1 },
    stages: stages.sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)),
  };
  return { group, years: [view] };
}

function shuffled(countries: readonly string[], random: () => number): string[] {
  return countries
    .map((id) => ({ id, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map((c) => c.id);
}

/** Someone's ten and their eleventh: more of those who qualify than of the others. */
function semiGuess(
  countries: readonly string[],
  result: readonly string[],
  random: () => number,
): SemiEntry {
  const believed = countries
    .map((id) => ({ id, at: random() + (result.includes(id) ? 0 : 0.35) }))
    .sort((a, b) => a.at - b.at)
    .map((c) => c.id);
  return { picks: believed.slice(0, result.length), reserve: believed[result.length] ?? null };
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

/** Moves the first two of the table to where the ending wants them; whether they got there. */
function stageEnding(
  predictions: Prediction[],
  ending: Ending,
  result: readonly string[],
  random: () => number,
): boolean {
  const ranked = predictions
    .map((p) => ({ p, score: scorePrediction(p.player, p.order, result) }))
    .sort((a, b) => b.score.total - a.score.total);
  const [first, second] = ranked;
  if (!first || !second) return true;
  // A champion worth the name: well above whoever is next.
  first.p.order = swapTowards(first.p.order, result, random, (s) =>
    Math.max(0, second.score.total + 12 - s.total),
  );
  if (ending === 'clear') return true;
  const top = scorePrediction('', first.p.order, result);
  const miss = (s: Score) =>
    ending === 'close'
      ? Math.abs(top.total - 1 - s.total)
      : // Level on all that the table breaks ties by (`standings`).
        Math.abs(top.total - s.total) +
        2 * Math.abs(top.exact - s.exact) +
        2 * Math.abs(top.close - s.close);
  second.p.order = swapTowards(second.p.order, result, random, miss);
  return miss(scorePrediction('', second.p.order, result)) === 0;
}

/** More than it nearly always takes; past it, another draw gets there sooner. */
const TRIES = 40;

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
  for (let step = 0; step < TRIES && left > 0; step++) {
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
