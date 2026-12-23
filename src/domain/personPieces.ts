import type { Game } from './game';
import { playerPieces, type Piece } from './pieces';
import { personKey } from './stats';
import type { Player } from './types';

/** Each person's piece across finals, by the key `stats.ts` joins them with; the newest wins. */
export function personPieces(
  finals: readonly Game[],
  archive: readonly Player[],
): Map<string, Piece> {
  const pieces = new Map<string, Piece>();
  for (const game of [...finals].sort((a, b) => a.year - b.year)) {
    const here = playerPieces(game, archive);
    for (const player of game.players) {
      const piece = here.get(player.id);
      if (piece) pieces.set(personKey(player), piece);
    }
  }
  return pieces;
}
