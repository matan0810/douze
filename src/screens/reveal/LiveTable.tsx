import type { CSSProperties } from 'react';
import { race, sealedFrom, withMe } from '../../domain/ceremony';
import { liveTable, type LiveRow } from '../../domain/studio';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import { HitsSoFar } from './HitsSoFar';
import { FEW, ROWS, SHORT } from './sizes';
import styles from './Wide.module.css';

/** Everyone's points as they stand, each country moving people up and down the table. */
export function LiveTable({ place }: { place: number }) {
  const { t } = useI18n();
  const max = useMedia(SHORT) ? ROWS.low : ROWS.tall;
  const { game, me } = useCast();
  // Sealed, the table stays as it was before the last countries; only the guesses go on.
  const seal = sealedFrom(game.result?.length ?? 0);
  const sealed = place <= seal;
  const now = new Map(race(game, place).map((r) => [r.player, r]));
  const rows = withMe(liveTable(game, sealed ? seal + 1 : place), me, max).map((row) => {
    const { predicted, gained, exact } = now.get(row.player) ?? row;
    return { ...row, predicted, gained, exact, ...(sealed && { moved: 0 }) };
  });
  const title = sealed ? t.studio.tableBefore(seal) : t.studio.table;
  const top = rows[0]?.total ?? 0;
  const few = rows.length <= FEW;
  const others = game.players.length - rows.length;
  return (
    <section className={`${styles.panel} ${few ? styles.few : ''}`} aria-label={title}>
      <h2>{title}</h2>
      <div className={styles.head} aria-hidden="true">
        <span />
        <span />
        <span className={styles.label}>{t.studio.player}</span>
        <span>{t.studio.guess}</span>
        <span>{t.studio.now}</span>
        <span>{t.studio.total}</span>
      </div>
      <ol className={styles.table} style={{ '--rows': rows.length } as CSSProperties}>
        {/* In a fixed order, each placed by its rank: so a row travels to its new place. */}
        {[...rows]
          .sort((a, b) => a.player.localeCompare(b.player))
          .map((row) => (
            <Row key={row.player} row={row} at={rows.indexOf(row)} top={top} few={few} />
          ))}
      </ol>
      {others > 0 && <p className={styles.others}>{t.studio.others(others)}</p>}
      {few && <HitsSoFar place={place} />}
    </section>
  );
}

function Row({ row, at, top, few }: { row: LiveRow; at: number; top: number; few: boolean }) {
  const { t } = useI18n();
  const { me, name, mark } = useCast();
  const { piece } = mark(row.player);
  const look = {
    '--at': at,
    '--share': `${top ? (row.total / top) * 100 : 0}%`,
    '--pc': `var(--piece-${piece})`,
  } as CSSProperties;
  return (
    <li className={row.player === me ? styles.me : ''} style={look}>
      <span className={styles.rank}>
        <b className="num">{row.rank}</b>
        <Moved by={row.moved} />
      </span>
      <Token mark={mark(row.player)} size={few ? 'md' : 'sm'} />
      <span className={styles.label}>{name(row.player)}</span>
      <span className="num">{row.predicted}</span>
      <span className={row.exact ? styles.hit : ''}>
        {row.exact ? t.results.hit : <bdi className="num">+{row.gained}</bdi>}
      </span>
      <strong className="num">{row.total}</strong>
    </li>
  );
}

function Moved({ by }: { by: number }) {
  const { t } = useI18n();
  if (!by) return null;
  const up = by > 0;
  const places = Math.abs(by);
  return (
    <span
      className={up ? styles.up : styles.down}
      role="img"
      aria-label={up ? t.studio.up(places) : t.studio.down(places)}
    >
      {places}
    </span>
  );
}
