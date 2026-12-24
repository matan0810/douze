import { useEffect, useRef } from 'react';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { usePraise } from '../../i18n/usePraise';
import { PodiumColumn } from '../../ui/PodiumColumn';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import styles from './Finale.module.css';
import { SHORT, WIDE } from './sizes';

const HEIGHTS = ['25dvh', '19dvh', '16.5dvh'];
const PLACES = [styles.at1, styles.at2, styles.at3];

/** Everyone back on the stage together, under the confetti. */
export function Finale() {
  const { t } = useI18n();
  const { table, me, name, mark, praise, open } = useCast();
  const say = usePraise();
  const short = useMedia(SHORT);
  const rest = table.slice(3);
  // People level on a place stand as high as each other.
  const shared = table[1]?.rank === 1;
  // In a large group my own place is not somewhere past the edge.
  const mine = useRef<HTMLLIElement>(null);
  const wide = useMedia(WIDE);
  useEffect(() => {
    if (!wide) mine.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [wide]);
  return (
    <>
      <h1 className={`stage-title ${styles.title}`}>{t.reveal.wellDone}</h1>
      <ol className={styles.columns}>
        {table.slice(0, 3).map((s, i) => {
          const [word] = praise(s.player);
          return (
            <PodiumColumn
              key={s.player}
              mark={mark(s.player)}
              ball={(s.rank > 1 ? 88 : shared ? 104 : 120) * (short ? 0.72 : 1)}
              height={HEIGHTS[s.rank - 1] ?? '0'}
              className={PLACES[i]}
              onOpen={() => open(s.player)}
            >
              <span className="visually-hidden">{t.reveal.place(s.rank)}</span>
              <strong className={`${styles.total} num`}>{s.total}</strong>
              <span className={styles.name}>{name(s.player)}</span>
              {word && !short && <span className={styles.word}>{say(word)}</span>}
            </PodiumColumn>
          );
        })}
      </ol>
      {rest.length > 0 && (
        <ol className={styles.rest} start={4} tabIndex={0} aria-label={t.reveal.everyoneElse}>
          {rest.map((s) => {
            const [word] = praise(s.player);
            const own = s.player === me;
            return (
              <li key={s.player} ref={own ? mine : undefined}>
                <button
                  type="button"
                  className={`${styles.next} ${own ? styles.me : ''}`}
                  onClick={() => open(s.player)}
                >
                  <b className="num">{s.rank}</b>
                  <Token mark={mark(s.player)} />
                  <span className={styles.who}>
                    <strong>{name(s.player)}</strong>
                    {word && <small>{say(word)}</small>}
                  </span>
                  <strong className="num">{s.total}</strong>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
