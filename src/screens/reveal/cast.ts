import { createContext, useContext } from 'react';
import type { Game } from '../../domain/game';
import type { Mark } from '../../domain/marks';
import type { Praise } from '../../domain/praise';
import type { Standing } from '../../domain/scoring';

/** Everyone in the ceremony, and what each scene may say of them. */
export interface Cast {
  game: Game;
  table: readonly Standing[];
  /** The person watching, when they are in the group. */
  me: string | undefined;
  name: (id: string) => string;
  mark: (id: string) => Mark;
  praise: (id: string) => Praise[];
  /** Opens a player's card. */
  open: (id: string) => void;
}

export const CastContext = createContext<Cast | null>(null);

export function useCast(): Cast {
  const cast = useContext(CastContext);
  if (!cast) throw new Error('useCast outside the reveal');
  return cast;
}
