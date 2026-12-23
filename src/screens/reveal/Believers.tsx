import { withMe } from '../../domain/ceremony';
import { liveTable } from '../../domain/studio';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import { FEW, ROWS, SHORT } from './sizes';
import styles from './Wide.module.css';

/** Beside the winner: who had put it highest. Nobody's points: they would tell the end. */
export function Believers() {
  const { t } = useI18n();
  const max = useMedia(SHORT) ? ROWS.low : ROWS.tall;
  const { game, me, name, mark } = useCast();
  const rows = liveTable(game, 1).sort((a, b) => a.predicted - b.predicted);
  return (
    <section
      className={`${styles.panel} ${rows.length <= FEW ? styles.few : ''}`}
      aria-label={t.studio.believers}
    >
      <h2>{t.studio.believers}</h2>
      <ol className={styles.believers}>
        {withMe(rows, me, max).map((r) => (
          <li key={r.player} className={r.player === me ? styles.me : ''}>
            <Token mark={mark(r.player)} size="sm" />
            <span className={styles.label}>{name(r.player)}</span>
            {r.exact ? (
              <span className="stage-hit">{t.reveal.hit}</span>
            ) : (
              <span>{t.reveal.guess(r.predicted)}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
