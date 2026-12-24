import type { GroupGames } from '../../../shared/groups';
import { countryById } from '../../domain/archive';
import { UNKNOWN } from '../../domain/marks';
import { memberName } from '../../domain/groupYear';
import { podium } from '../../domain/podium';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { PlayerBall } from '../../stage/PlayerBall';
import { resultYear, useShown } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { Flag } from '../../ui/Flag';
import { PodiumColumn } from '../../ui/PodiumColumn';
import { Token } from '../../ui/Token';
import styles from './GroupPodium.module.css';

/** Balls for a new group up to this many; a larger one is a row of small ones. */
const BALLS = 9;
/** The beams of the first three, on phones of every height. */
const HEIGHTS = [
  'clamp(118px, 19.2dvh, 152px)',
  'clamp(93px, 15.2dvh, 120px)',
  'clamp(76px, 12.4dvh, 98px)',
];
/** The first in the middle; read, and moved through by keyboard, in their order. */
const PLACES = [styles.at1, styles.at2, styles.at3];

/**
 * Who the group is, on the stage: the first three on the podium and everyone after them in a
 * row, each leading to their page. Before the first result, everyone stands together.
 */
export function GroupPodium({ source }: { source: GroupGames }) {
  const { t, language } = useI18n();
  const shown = useShown();
  const marks = useMarks();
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
                <PlayerBall mark={mark} size={72} />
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
  const first = found.rows.slice(0, 3);
  const rest = found.rows.slice(3);
  return (
    <section className={styles.podium} aria-label={t.home.podium}>
      <ol className={styles.columns}>
        {first.map((row, i) => (
          // People who share a place still stand one beside the other.
          <PodiumColumn
            key={row.id}
            mark={marks.get(row.id) ?? UNKNOWN}
            ball={i === 0 ? 104 : 82}
            height={HEIGHTS[i] ?? '0'}
            className={PLACES[i]}
            href={href(row.id)}
          >
            <span className="visually-hidden">{t.home.place(row.rank)}</span>
            <strong className={styles.name}>{row.name[language]}</strong>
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
          </PodiumColumn>
        ))}
      </ol>
      {rest.length > 0 && (
        <ol className={styles.rest} start={4}>
          {rest.map((row) => (
            <li key={row.id}>
              <a href={href(row.id)} className={styles.next} aria-label={row.name[language]}>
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
