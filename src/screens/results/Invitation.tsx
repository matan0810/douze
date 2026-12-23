import { routeHash } from '../../domain/routes';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { StageBall } from '../../stage/StageBall';
import { useShown, useShownGame } from '../../state/shown';
import { StageTabs } from '../../ui/StageTabs';
import { YearSelect } from '../../ui/YearSelect';
import styles from './ResultsScreen.module.css';

/** In place of a final's end, until its ceremony is watched here: the way to it, or past it. */
export function Invitation({ year }: { year: number }) {
  const { t } = useI18n();
  const { onWatched } = useShown();
  const game = useShownGame(year);
  if (!game) return null;
  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <StageTabs
          year={year}
          semis={game.semis.length}
          season={game.options.season}
          view="table"
        />
        <YearSelect year={year} view="table" />
      </div>
      <StageBall show={{ kind: 'brand' }} className={styles.inviteBall} />
      <div className={`${styles.empty} ${styles.invite}`}>
        <h1 className="stage-title" style={{ fontSize: fit(t.invite.title, 104) }}>
          {t.invite.title}
        </h1>
        <p>{t.invite.text}</p>
        <a className="stage-cta" href={routeHash({ name: 'final', year, view: 'reveal' })}>
          {t.reveal.open}
        </a>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            onWatched(year);
            navigate({ name: 'final', year, view: 'table' });
          }}
        >
          {t.invite.skip}
        </button>
      </div>
    </div>
  );
}
