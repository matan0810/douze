import { isPiece, PIECES, type Piece } from '../../shared/pieces';
import type { Member } from '../../shared/groups';
import { sameName, type Game } from './game';
import type { Player } from './types';

export { isPiece, PIECES, type Piece };

/**
 * Everyone's piece in a final: the one the group keeps for them, or the archive's
 * (players.json), and for a player added on a device the first one nobody in it has.
 */
export function playerPieces(game: Game, archive: readonly Player[]): Map<string, Piece> {
  const own = new Map(archive.flatMap((p) => (p.piece ? [[p.id, p.piece] as const] : [])));
  const kept = new Map(game.players.map((p) => [p.id, p.piece]));
  return deal(
    game.players.map((p) => p.id),
    (id) => kept.get(id) ?? own.get(id),
  );
}

/** The pieces of a group's members, by id: the ones it keeps, and a free one for the rest. */
export function groupPieces(
  members: readonly Member[],
  archive: readonly Player[],
): Map<string, Piece> {
  const byId = new Map(members.map((m) => [m.id, m]));
  return deal(
    members.map((m) => m.id),
    (id) => {
      const member = byId.get(id);
      return member?.piece ?? archive.find((p) => sameName(p.name, member?.name ?? ''))?.piece;
    },
  );
}

/**
 * The pieces of names not yet joined, by name, in the order they joined: the archive's players
 * keep theirs, whatever the group.
 */
export function memberPieces(
  names: readonly string[],
  archive: readonly Player[],
): Map<string, Piece> {
  return deal(names, (name) => archive.find((p) => sameName(p.name, name))?.piece);
}

/** Everyone's own piece first, then the free ones in order. */
function deal(who: readonly string[], own: (id: string) => Piece | undefined) {
  const pieces = new Map<string, Piece>();
  for (const id of who) {
    const piece = own(id);
    if (piece) pieces.set(id, piece);
  }
  const taken = new Set(pieces.values());
  let next = 0;
  for (const id of who) {
    if (pieces.has(id)) continue;
    const free = PIECES.filter((p) => !taken.has(p));
    // more players than pieces: the colours come round again
    const piece = free[0] ?? PIECES[next++ % PIECES.length] ?? 'pink';
    pieces.set(id, piece);
    taken.add(piece);
  }
  return pieces;
}
