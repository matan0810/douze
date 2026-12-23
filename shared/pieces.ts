/**
 * The game pieces: a colour that is a player's own on every screen and every year
 * (DESIGN.md, section 2). The server gives a new member the first one nobody has.
 */
export const PIECES = ['pink', 'cyan', 'violet', 'gold', 'lime', 'coral', 'sky', 'orange'] as const;
export type Piece = (typeof PIECES)[number];

export function isPiece(value: unknown): value is Piece {
  return PIECES.some((piece) => piece === value);
}

/** The first colour nobody has yet; with more people than colours, they come round again. */
export function freePiece(taken: readonly (string | null)[]): Piece {
  return (
    PIECES.find((piece) => !taken.includes(piece)) ??
    PIECES[taken.length % PIECES.length] ??
    PIECES[0]
  );
}
