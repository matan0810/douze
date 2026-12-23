import type { CSSProperties, ReactNode } from 'react';
import type { Mark } from '../domain/marks';
import { PlayerBall } from '../stage/PlayerBall';
import styles from './PodiumColumn.module.css';

interface Props {
  mark: Mark;
  /** The ball's width, in pixels. */
  ball: number;
  /** How high the beam stands, as a CSS length. */
  height: string;
  className?: string | undefined;
  /** Over the ball. */
  above?: ReactNode;
  /** Their page, or what a tap does. */
  href?: string;
  onOpen?: () => void;
  children: ReactNode;
}

/** A player on the stage: their ball on a beam of their colour, with words on the beam. */
export function PodiumColumn(props: Props) {
  const { mark, ball, height, className = '', above, href, onOpen, children } = props;
  const look = { '--pc': `var(--piece-${mark.piece})`, '--height': height } as CSSProperties;
  const inside = (
    <>
      {above}
      <PlayerBall mark={mark} size={ball} />
      <span className={styles.beam}>{children}</span>
    </>
  );
  return (
    <li className={`${styles.column} ${className}`} style={look}>
      {href ? (
        <a href={href} className={styles.player}>
          {inside}
        </a>
      ) : (
        <button type="button" className={styles.player} onClick={onOpen}>
          {inside}
        </button>
      )}
    </li>
  );
}
