import type { CSSProperties } from 'react';
import { countryById } from '../../domain/archive';
import type { Mark } from '../../domain/marks';
import type { Podium, PodiumRow } from '../../domain/podium';
import { useI18n } from '../../i18n/context';
import { PlayerBall } from '../../stage/PlayerBall';
import { Flag } from '../../ui/Flag';
import styles from './GroupPodium.module.css';

interface Props {
  row: PodiumRow;
  /** Where they stand: people who share a place still stand one beside the other. */
  position: 1 | 2 | 3;
  mark: Mark;
  by: Podium['by'];
  /** The player's own page. */
  href: string;
}

/** One of the first three: their ball on a beam of their colour, and what they have won. */
export function PodiumColumn({ row, position, mark, by, href }: Props) {
  const { t, language } = useI18n();
  const colour = { '--pc': `var(--piece-${mark.piece})` } as CSSProperties;
  return (
    <li className={`${styles.column} ${styles[`at${position}`]}`} style={colour}>
      <a href={href} className={styles.player}>
        <PlayerBall mark={mark} size={position === 1 ? 104 : 82} />
        <span className={styles.beam}>
          <span className="visually-hidden">{t.home.place(row.rank)}</span>
          <strong className={styles.name}>{row.name[language]}</strong>
          <span className={styles.what}>
            {by === 'titles' ? t.home.titles(row.titles) : t.points(row.points)}
          </span>
          <span className={styles.won}>
            {row.won.slice(-3).map((id, i) => (
              <Flag key={i} country={countryById.get(id)} size="lg" />
            ))}
          </span>
        </span>
      </a>
    </li>
  );
}
