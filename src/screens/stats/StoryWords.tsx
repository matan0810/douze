import { UNKNOWN } from '../../domain/marks';
import type { Game } from '../../domain/game';
import { scoredPlayers } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { PlayerBall } from '../../stage/PlayerBall';
import { useMarks } from '../../state/useMarks';
import { Rail } from './Rail';
import styles from './Stats.module.css';
import type { Story } from './stories';

interface Props {
  story: Story;
  list: readonly Story[];
  game: Game;
  me: string | undefined;
  /** The story after this one. */
  next: string | undefined;
  onTell: (key: string | undefined) => void;
}

/** The words of one story under the ball, where everyone stood on it, and the way to the next. */
export function StoryWords({ story, list, game, me, next, onTell }: Props) {
  const { t, language } = useI18n();
  const marks = useMarks();
  const mark = (id: string) => marks.get(id) ?? UNKNOWN;
  const { country, pair } = story;
  const actual = country ? (game.result?.indexOf(country) ?? -1) + 1 : 0;
  return (
    <>
      <div key={story.key} className={`${styles.story} fade`} aria-live="polite">
        <p className={`stage-chip ${styles.over}`}>{story.label}</p>
        <h1 className="stage-title" style={{ fontSize: fit(story.title, 116) }}>
          {story.title}
        </h1>
        <p className={styles.text}>{story.text}</p>
      </div>
      {/* Before the plot, whose height changes: the button stays put from story to story. */}
      <button type="button" className="stage-cta" onClick={() => onTell(next)}>
        {story.key.startsWith('country:') ? t.stats.back : t.stats.next}
      </button>
      <div className={styles.where}>
        {country && actual > 0 && (
          <Rail
            size={game.finalists.length}
            actual={actual}
            me={me}
            people={scoredPlayers(game).map((p) => ({
              id: p.id,
              name: p.name[language],
              mark: mark(p.id),
              place: p.order.indexOf(country) + 1,
            }))}
          />
        )}
        {pair && (
          <div className={styles.pair}>
            {pair.map((id) => (
              <PlayerBall key={id} mark={mark(id)} size={78} />
            ))}
          </div>
        )}
      </div>
      <ul className={styles.chips} aria-label={t.stats.learned}>
        {list.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              className={s.key === story.key ? `${styles.chip} ${styles.on}` : styles.chip}
              aria-pressed={s.key === story.key}
              onClick={() => onTell(s.key)}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
