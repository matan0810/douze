import type { FinalView } from '../domain/routes';
import type { Game } from '../domain/game';
import { useI18n } from '../i18n/context';
import { StageTabs } from './StageTabs';
import { YearSelect } from './YearSelect';
import styles from './YearBar.module.css';

/** Over the ball: the year, and beside it the stages of that year, in one line. */
export function YearBar({ game, view }: { game: Game; view: FinalView }) {
  const { t } = useI18n();
  const { year, semis, options } = game;
  return (
    <div className={styles.bar}>
      <YearSelect year={year} view={view} />
      {view === 'stats' ? (
        // Only where there is something else it could be about.
        semis.length > 0 && <span className={styles.about}>{t.stats.ofFinal}</span>
      ) : (
        <StageTabs year={year} semis={semis.length} season={options.season} view={view} />
      )}
    </div>
  );
}
