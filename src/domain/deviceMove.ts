import type { GroupGames, GroupView, Member, Moved } from '../../shared/groups';
import type { StageView, YearView } from '../../shared/years';
import { sameName, type Game, type GamePlayer } from './game';
import { qualifierCount } from './semis';
import type { Bilingual } from './types';

/**
 * Predictions kept on this device, offered for a move into the group (the owner, 2026-12-23:
 * nothing is lost, and nothing is deleted without its person's yes). The group's own
 * predictions always win: only what it lacks is offered.
 */
export interface Movable {
  /** The player's id on this device. */
  id: string;
  name: Bilingual;
  /** The member with the same name, when there is one. */
  member?: Member;
  entries: Moved['entries'];
}

export interface Offer {
  year: number;
  /** Whether the group plays the year: until a manager opens it there is nowhere to move to. */
  open: boolean;
  people: Movable[];
}

/** A player's predictions as the group's stages take them: only the countries still in each. */
function entriesOf(game: Game, player: GamePlayer, stages: readonly StageView[]) {
  return stages.flatMap(({ stage, countries, joker }): Moved['entries'] => {
    const field = new Set(countries);
    if (stage === 'final') {
      const order = player.order.filter((id) => field.has(id));
      const own = joker && player.joker && field.has(player.joker) ? player.joker : null;
      return order.length ? [{ stage, entry: { order, joker: own } }] : [];
    }
    const semi = game.semis[stage === 'semi-1' ? 0 : 1];
    const pick = semi?.predictions.find((p) => p.player === player.id);
    if (!pick) return [];
    const reserve = pick.reserve && field.has(pick.reserve) ? pick.reserve : null;
    const picks = pick.picks
      .filter((id) => field.has(id) && id !== reserve)
      .slice(0, qualifierCount([...countries]));
    return picks.length ? [{ stage, entry: { picks, reserve } }] : [];
  });
}

function hasPrediction(game: Game, player: GamePlayer): boolean {
  return (
    player.order.length > 0 ||
    game.semis.some((s) => s.predictions.some((p) => p.player === player.id && p.picks.length > 0))
  );
}

/** What of `game` the group lacks. A stage still open hides others' predictions: the server
 * keeps those it has, whatever is sent. */
export function offerOf(
  game: Game,
  view: YearView | undefined,
  { members }: Pick<GroupView, 'members'>,
): Offer | undefined {
  const people = game.players.flatMap((player): Movable[] => {
    if (!hasPrediction(game, player)) return [];
    const member = members.find((m) => sameName(player.name, m.name));
    const has = (stage: StageView) =>
      !!member &&
      (stage.done.includes(member.id) || stage.entries.some((e) => e.member === member.id));
    const entries = entriesOf(
      game,
      player,
      (view?.stages ?? []).filter((stage) => !has(stage)),
    );
    if (view && !entries.length) return [];
    return [{ id: player.id, name: player.name, ...(member ? { member } : {}), entries }];
  });
  return people.length ? { year: game.year, open: !!view, people } : undefined;
}

/** Every final changed on this device that holds something the group lacks, newest first. */
export function offers(games: readonly Game[], { group, years }: GroupGames): Offer[] {
  return games
    .flatMap(
      (game) =>
        offerOf(
          game,
          years.find((y) => y.year === game.year),
          group,
        ) ?? [],
    )
    .sort((a, b) => b.year - a.year);
}

/**
 * A person's own predictions that may still be saved by them: the open stages where the group
 * has none of theirs, whatever name they had on the device.
 */
export function ownEntries(person: Movable, view: YearView, me: string): Moved['entries'] {
  return person.entries.filter(({ stage }) => {
    const found = view.stages.find((s) => s.stage === stage);
    return !!found && !found.locked && !found.entries.some((e) => e.member === me);
  });
}
