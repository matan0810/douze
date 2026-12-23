import type { GroupGames } from '../../../shared/groups';
import { archive } from '../../domain/archive';
import { badges } from '../../domain/badges';
import { playerPieces } from '../../domain/pieces';
import { gameStandings } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { resultYear, useShown } from '../../state/shown';
import { DeviceGames } from '../groups/DeviceGames';
import { Leaderboard } from '../results/Leaderboard';
import { Countdown } from './Countdown';
import styles from './GroupHome.module.css';
import { ScoringRules } from './ScoringRules';
import { TurnCard } from './TurnCard';

/** The group's front page: what waits for me, the last table, and how scoring works. */
export function GroupHome({ source }: { source: GroupGames }) {
  const { t, language } = useI18n();
  const shown = useShown();
  const year = resultYear(shown);
  const game = year === undefined ? undefined : shown.games.get(year);
  const table = game ? gameStandings(game) : [];

  return (
    <div className={styles.page}>
      <div className={`${styles.column} rise`}>
        <TurnCard source={source} />
        <DeviceGames key={source.group.id} source={source} />
        <Countdown />
      </div>
      <div className={styles.column}>
        {game && table.length > 0 && (
          <section className={styles.column} aria-labelledby="last-table">
            <h2 id="last-table" className="section-label">
              {t.turn.table(game.year)}
            </h2>
            <Leaderboard
              year={game.year}
              table={table}
              names={new Map(game.players.map((p) => [p.id, p.name[language]]))}
              pieces={playerPieces(game, archive.players)}
              badges={badges(game)}
            />
          </section>
        )}
      </div>
      <div className={styles.rules}>
        <ScoringRules size={game?.finalists.length || 25} />
      </div>
    </div>
  );
}
