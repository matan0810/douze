import { sameName, type Game } from './game';
import type { Player } from './types';

/**
 * Each player's game piece: a colour that is theirs on every screen and every year
 * (DESIGN.md, section 2). The archive's players name theirs in players.json; a player added
 * on a device takes the first one nobody in that final has, in the order of the final.
 */
export const PIECES = ['pink', 'cyan', 'violet', 'gold', 'lime', 'coral', 'sky', 'orange'] as const;
export type Piece = (typeof PIECES)[number];

export function isPiece(value: unknown): value is Piece {
  return PIECES.some((piece) => piece === value);
}

export function playerPieces(game: Game, archive: readonly Player[]): Map<string, Piece> {
  const own = new Map(archive.flatMap((p) => (p.piece ? [[p.id, p.piece] as const] : [])));
  return deal(
    game.players.map((p) => p.id),
    (id) => own.get(id),
  );
}

/**
 * The pieces of a group's members, by name, in the order they joined: the archive's players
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
