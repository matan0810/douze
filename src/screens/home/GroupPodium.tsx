import type { CSSProperties } from 'react';
import type { GroupGames } from '../../../shared/groups';
import { countryById } from '../../domain/archive';
import { UNKNOWN } from '../../domain/marks';
import { memberName } from '../../domain/groupYear';
import { podium } from '../../domain/podium';
import { routeHash } from '../../domain/routes';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { PlayerBall } from '../../stage/PlayerBall';
import { resultYear, useShown } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import { SHORT } from '../reveal/sizes';
import styles from './GroupPodium.module.css';
import { PodiumStep } from './PodiumStep';

/** Balls for a new group up to this many; a larger one is a row of small ones. */
const BALLS = 9;
/** So few that their balls are larger. */
const FEW = 3;
/** Where the first three stand. */
const PLACES = [1, 2, 3] as const;

/**
 * Who the group is, on the stage: the first three on the podium and everyone after them in a
 * row, each leading to their page. Before the first result, everyone stands together.
 */
export function GroupPodium({ source }: { source: GroupGames }) {
  const { t, language } = useI18n();
  const shown = useShown();
  const marks = useMarks();
  const short = useMedia(SHORT);
  // A final whose ceremony waits counts for nothing yet: the titles would tell who won.
  const told = [...shown.games.values()].filter((g) => g.year !== shown.waiting);
  const found = podium(told);
  const year = resultYear(shown);

  if (!found || year === undefined) {
    const { members } = source.group;
    return (
      <ul className={styles.everyone} aria-label={t.home.players}>
        {members.map((m) => {
          const mark = marks.get(m.id) ?? UNKNOWN;
          return (
            <li key={m.id} className={styles.one}>
              {members.length > BALLS ? (
                <Token mark={mark} />
              ) : (
                <PlayerBall mark={mark} size={members.length <= FEW && !short ? 100 : 72} />
              )}
              <span>{memberName(m, language)}</span>
            </li>
          );
        })}
      </ul>
    );
  }

  const href = (id: string) => {
    // Their table of the last final they were scored in.
    const last = told
      .filter((g) => g.result && g.players.some((p) => p.id === id && p.order.length))
      .map((g) => g.year);
    return routeHash({ name: 'player', year: last.length ? Math.max(...last) : year, id });
  };
  const balls = short ? ([72, 60] as const) : ([94, 78] as const);
  const first = found.rows.slice(0, 3);
  const rest = found.rows.slice(3);
  return (
    <section className={styles.podium} aria-label={t.home.podium}>
      <div className={styles.room}>
        <ol className={styles.columns} style={{ '--first-ball': `${balls[0]}px` } as CSSProperties}>
          {first.map((row, i) => (
            // People who share a place still stand one beside the other.
            <PodiumStep
              key={row.id}
              mark={marks.get(row.id) ?? UNKNOWN}
              ball={i === 0 ? balls[0] : balls[1]}
              at={PLACES[i] ?? 3}
              rank={row.rank}
              href={href(row.id)}
              place={t.home.place(row.rank)}
              name={row.name[language]}
            >
              <span className={styles.what}>
                {found.by === 'points'
                  ? t.points(row.points)
                  : row.titles
                    ? t.home.titles(row.titles)
                    : t.home.highest(row.highest)}
              </span>
              <span className={styles.won}>
                {row.won.slice(-3).map((id, k) => (
                  <Flag key={k} country={countryById.get(id)} size="lg" />
                ))}
              </span>
            </PodiumStep>
          ))}
        </ol>
      </div>
      {rest.length > 0 && (
        <ol className={styles.rest} start={4}>
          {rest.map((row) => (
            <li key={row.id}>
              <a
                href={href(row.id)}
                className={styles.next}
                aria-label={row.name[language]}
                draggable={false}
              >
                <Token mark={marks.get(row.id) ?? UNKNOWN} />
                <span className="num">{row.rank}</span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
