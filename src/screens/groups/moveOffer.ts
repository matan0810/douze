import type { GroupGames } from '../../../shared/groups';
import { ownEntries, type Movable, type Offer } from '../../domain/deviceMove';
import { planKey } from '../../domain/plan';
import { api, type Failure } from '../../net/api';
import { browserStore } from '../../state/games';

export type MoveAnswer =
  | { ok: false; error: Failure }
  /** How many people's predictions went, and whose are only on this device still. */
  | { ok: true; count: number; left: Movable[] };

/**
 * Moves a year from this device into the group: a player their own predictions, into the open
 * stages; a manager everyone's. Nothing is deleted here, so a move cut short can be made again.
 */
export async function moveOffer(
  { year, people }: Offer,
  { group, years }: GroupGames,
  who: string | undefined,
  manager: boolean,
): Promise<MoveAnswer> {
  const view = years.find((y) => y.year === year);
  if (!view) return { ok: false, error: 'not-found' };
  let count = 0;
  const left: Movable[] = [];
  for (const person of people) {
    const mine = person.id === who;
    if (!mine && !manager) {
      left.push(person);
      continue;
    }
    // My name here, when someone else was picked as me, is not this person's.
    if (!mine && person.member?.id === group.me.id) {
      left.push(person);
      continue;
    }
    if (manager) {
      const name = mine ? group.me.name : (person.member?.name ?? person.name.he);
      const answer = await api.moveIn(group.id, year, { name, entries: person.entries });
      if (!answer.ok && answer.error !== 'name-taken') return answer;
      if (answer.ok) count++;
      // Their person holds the name, and saves for themselves.
      else left.push(person);
    } else {
      const own = ownEntries(person, view, group.me.id);
      for (const { stage, entry } of own) {
        const answer = await api.saveEntry(group.id, year, stage, entry);
        if (!answer.ok) return answer;
      }
      if (own.length) count++;
      if (own.length < person.entries.length) left.push(person);
    }
    if (mine) movePlan(year, person.id, group.me.id);
  }
  return { ok: true, count, left };
}

/** A plan in progress goes on where it stopped, under the person's place in the group. */
function movePlan(year: number, from: string, to: string) {
  const plan = browserStore.get(planKey(year, from));
  if (plan && browserStore.get(planKey(year, to)) === null)
    browserStore.set(planKey(year, to), plan);
}
