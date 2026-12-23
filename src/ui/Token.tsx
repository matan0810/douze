import type { CSSProperties } from 'react';
import type { Mark } from '../domain/marks';
import type { Piece } from '../domain/pieces';
import styles from './Token.module.css';

type Props = { size?: 'sm' | 'md' | 'lg' | 'xl' } & (
  { mark: Mark; name?: never; piece?: never } | { mark?: never; name: string; piece: Piece }
);

/** A player's game piece, small: a glossy ball in their colour with their initial. */
export function Token({ size = 'md', ...who }: Props) {
  const { initial, piece, second } = who.mark ?? {
    initial: who.name.trim().charAt(0).toUpperCase(),
    piece: who.piece,
    second: undefined,
  };
  const colours = {
    '--first': `var(--piece-${piece})`,
    '--second': `var(--piece-${second ?? piece})`,
  } as CSSProperties;
  return (
    <span
      className={[styles.token, styles[size], initial.length > 1 && styles.two]
        .filter(Boolean)
        .join(' ')}
      style={colours}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
