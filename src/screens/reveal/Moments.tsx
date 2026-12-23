import { useI18n } from '../../i18n/context';
import { usePraise } from '../../i18n/usePraise';
import { fit } from '../../stage/fit';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import styles from './Moments.module.css';

/** Everyone after the third place, from the last up, each with a good word. */
export function Moments() {
  const { t } = useI18n();
  const { table, me, name, mark, praise, open } = useCast();
  const say = usePraise();
  const rest = table.filter((s) => s.rank > 3).reverse();
  return (
    <>
      <h1
        className="stage-title"
        style={{ fontSize: fit(t.reveal.moments, 62), textAlign: 'center' }}
      >
        {t.reveal.moments}
      </h1>
      {/* A list that scrolls by itself: the way on stays under the thumb. */}
      <ol className={styles.list} tabIndex={0} aria-label={t.reveal.moments}>
        {rest.map((s) => {
          const [word] = praise(s.player);
          return (
            <li key={s.player}>
              <button
                type="button"
                className={`${styles.row} ${s.player === me ? styles.me : ''}`}
                onClick={() => open(s.player)}
              >
                <span className={`${styles.rank} num`}>{s.rank}</span>
                <Token mark={mark(s.player)} />
                <span className={styles.words}>
                  <strong>{name(s.player)}</strong>
                  {word && <span>{say(word)}</span>}
                </span>
                <span className={`${styles.points} num`}>{s.total}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
