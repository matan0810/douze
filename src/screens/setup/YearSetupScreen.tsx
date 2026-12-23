import { can } from '../../../shared/capabilities';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useGame } from '../../state/context';
import { PageTitle } from '../../ui/PageTitle';
import { useYearView } from '../groupYear/useYearView';
import { useGroupView } from '../groups/useGroupView';
import styles from './YearSetup.module.css';
import { YearForm } from './YearForm';

/** A manager opens a year in the group, or changes one it already plays. */
export function YearSetupScreen({ id, year }: { id: string; year: number }) {
  const { t } = useI18n();
  const group = useGroupView(id);
  const manager = group.state.kind === 'ready' && can(group.state.view.me.role, 'settings.write');
  const { state, show } = useYearView(id, manager, year);
  const known = useGame(year);
  const opened = state.kind === 'ready' && state.view.stages.length > 0;
  const failure =
    group.state.kind === 'failed'
      ? t.errors[group.state.error]
      : group.state.kind === 'out'
        ? t.group.signedOut
        : group.state.kind === 'ready' && !manager
          ? t.errors.forbidden
          : state.kind === 'failed'
            ? t.errors[state.error]
            : undefined;

  return (
    <div className={styles.page}>
      <PageTitle
        eyebrow={t.eyebrow.settings(year)}
        start={opened ? t.setup.detailsStart : t.setup.openStart}
        end={t.setup.titleEnd(year)}
        lead={failure || state.kind !== 'ready' ? '' : opened ? t.setup.saveHint : t.setup.openHint}
        aside={
          <a className="btn btn-quiet" href={routeHash({ name: 'group', id })}>
            {t.setup.back}
          </a>
        }
      />
      {failure ? (
        <p className="note note-warn" role="alert">
          {failure}
        </p>
      ) : state.kind === 'ready' ? (
        <YearForm group={id} view={state.view} known={known} onView={show} />
      ) : (
        <p>{t.group.loading}</p>
      )}
    </div>
  );
}
