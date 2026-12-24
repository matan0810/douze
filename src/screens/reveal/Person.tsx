import { countryById } from '../../domain/archive';
import { useMedia } from '../../hooks/useMedia';
import { useCountUp } from '../../hooks/useCountUp';
import { useI18n } from '../../i18n/context';
import { usePraise } from '../../i18n/usePraise';
import { fit } from '../../stage/fit';
import { PlayerBall } from '../../stage/PlayerBall';
import { Flag } from '../../ui/Flag';
import { useCast } from './cast';
import styles from './Person.module.css';
import { tieBreaks } from '../../domain/scoring';
import { useTieText } from '../../i18n/useTieText';
import { PersonDetails } from './PersonDetails';
import { WIDE } from './sizes';

const FLAGS = 5;

/** A moment for one person (or for people level on the place): who, how much, and what for. */
export function Person({ rank, players }: { rank: number; players: readonly string[] }) {
  const { t, language } = useI18n();
  const { game, table, name, mark, praise } = useCast();
  const say = usePraise();
  const wide = useMedia(WIDE);
  const [first = ''] = players;
  const score = table.find((s) => s.player === first);
  const points = useCountUp(score?.total ?? 0, 200);
  const alone = players.length === 1;
  const names = new Intl.ListFormat(language, { type: 'conjunction' }).format(players.map(name));
  const tie = rank === 1 ? tieBreaks(table).find((b) => players.includes(b.first)) : undefined;
  const explain = useTieText(name);
  const exact = alone && score ? score.rows.filter((r) => r.off === 0) : [];

  return (
    <div className={styles.person}>
      <p className={`stage-chip ${styles.rank}`}>
        {rank === 1 ? t.reveal.title(game.year) : t.reveal.third}
      </p>
      {!alone && (
        <div className={styles.together}>
          {players.slice(0, 5).map((id) => (
            <PlayerBall key={id} mark={mark(id)} size={64} />
          ))}
        </div>
      )}
      <h1
        className={`stage-title ${styles.name}`}
        style={{
          fontSize: wide
            ? `min(19dvh, ${fit(names, 300)})`
            : `min(17dvh, ${fit(names, rank === 1 ? 160 : 136)})`,
        }}
        aria-live="polite"
      >
        {names}
      </h1>
      <p className={`${styles.points} num`} aria-label={t.points(score?.total ?? 0)}>
        {points}
      </p>
      {tie && <p className={styles.tie}>{explain(tie)}</p>}
      {alone && praise(first).map((p) => <p key={p.kind}>{say(p)}</p>)}
      {wide && alone && score && <PersonDetails score={score} />}
      {!wide && exact.length > 0 && (
        <p className={styles.exact}>
          <span className={`stage-hit ${styles.hit}`}>{t.reveal.hit}</span>
          {exact.slice(0, FLAGS).map((r) => (
            <span key={r.country}>
              <span className="visually-hidden">{countryById.get(r.country)?.name[language]}</span>
              <Flag country={countryById.get(r.country)} size="xl" />
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
