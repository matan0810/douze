import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { PlayerBall } from '../../stage/PlayerBall';
import { useCast } from './cast';
import styles from './Duel.module.css';
import { WIDE } from './sizes';

/** Beside this many the balls are small. */
const LARGE = 3;

/** Whoever can still be the champion, side by side in the dark, and nothing that tells who. */
export function Duel({ players }: { players: readonly string[] }) {
  const { t } = useI18n();
  const { name, mark } = useCast();
  const wide = useMedia(WIDE);
  const left = t.reveal.left(players.length);
  const size = (players.length > LARGE ? 84 : players.length > 2 ? 104 : 150) * (wide ? 1.8 : 1);
  return (
    <div className={styles.duel}>
      <h1 className="stage-title" style={{ fontSize: `min(15dvh, ${fit(left, 96)})` }}>
        {left}
      </h1>
      <ul className={styles.people}>
        {players.map((id) => (
          <li key={id}>
            <PlayerBall mark={mark(id)} size={size} />
            <strong>{name(id)}</strong>
          </li>
        ))}
      </ul>
      <p>{t.reveal.whoTakes}</p>
    </div>
  );
}
