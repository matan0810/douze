import type { CSSProperties, ReactNode } from 'react';
import type { Mark } from '../../domain/marks';
import { PlayerBall } from '../../stage/PlayerBall';
import styles from './PodiumStep.module.css';

interface Props {
  mark: Mark;
  /** The ball's width, in pixels. */
  ball: number;
  /** Where they stand: the first in the middle, the second and the third beside it. */
  at: 1 | 2 | 3;
  /** Their place, which people who are level share. */
  rank: number;
  href: string;
  /** Read out before the name: the number on the step is a picture. */
  place: string;
  name: string;
  children: ReactNode;
}

const METALS = [styles.gold, styles.silver, styles.bronze];

/** One of the first three: their ball on a solid step of the podium, in a light of their colour. */
export function PodiumStep({ mark, ball, at, rank, href, place, name, children }: Props) {
  const look = { '--pc': `var(--piece-${mark.piece})`, '--ball': `${ball}px` } as CSSProperties;
  return (
    <li className={`${styles.column} ${styles[`at${at}`]}`} style={look}>
      {/* Dragged, a link shows the browser's own label of it: a pull on a ball is no copy of an address. */}
      <a href={href} className={styles.player} draggable={false}>
        <PlayerBall mark={mark} size={ball} />
        <span className={styles.step}>
          <span className="visually-hidden">{place}</span>
          <strong className={styles.name}>{name}</strong>
          {children}
          <span className={`${styles.number} ${METALS[rank - 1] ?? ''}`} aria-hidden="true">
            {rank}
          </span>
        </span>
      </a>
    </li>
  );
}
