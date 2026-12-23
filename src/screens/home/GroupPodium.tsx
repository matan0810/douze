import type { GroupGames } from '../../../shared/groups';
import type { Mark } from '../../domain/marks';
import { memberName } from '../../domain/groupYear';
import { podium } from '../../domain/podium';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { PlayerBall } from '../../stage/PlayerBall';
import { resultYear, useShown } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { Token } from '../../ui/Token';
import styles from './GroupPodium.module.css';
import { PodiumColumn } from './PodiumColumn';

const UNKNOWN: Mark = { initial: '?', piece: 'violet' };
/** Balls for a new group up to this many; a larger one is a row of small ones. */
const BALLS = 9;

/**
 * Who the group is, on the stage: the first three on the podium and everyone after them in a
 * row, each leading to their page. Before the first result, everyone stands together.
 */
export function GroupPodium({ source }: { source: GroupGames }) {
  const { t, language } = useI18n();
  const shown = useShown();
  const marks = useMarks();
  const found = podium(shown.games.values());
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
    const last = shown.years.find(
      (y) =>
        shown.games.get(y)?.result &&
        shown.games.get(y)?.players.some((p) => p.id === id && p.order.length),
    );
    return routeHash({ name: 'player', year: last ?? year, id });
  };
  const first = found.rows.slice(0, 3);
  const rest = found.rows.slice(3);
  return (
    <section className={styles.podium} aria-label={t.home.podium}>
      <ol className={styles.columns}>
        {first.map((row, i) => (
          <PodiumColumn
            key={row.id}
            row={row}
            position={i === 0 ? 1 : i === 1 ? 2 : 3}
            mark={marks.get(row.id) ?? UNKNOWN}
            by={found.by}
            href={href(row.id)}
          />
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
