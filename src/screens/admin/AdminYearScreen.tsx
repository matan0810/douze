import { useState } from 'react';
import { isYearOver } from '../../../shared/years';
import { Corrections } from './Corrections';
import { draftFrom, formOf, unsavedIn, type YearForm as Form } from '../../domain/yearSetup';
import { baselineGame } from '../../state/games';
import { routeHash } from '../../domain/routes';
import { navigate } from '../../hooks/useRoute';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { officialApi } from '../../net/api';
import { Failed } from '../../ui/Failed';
import { Loading } from '../../ui/Loading';
import { PageTitle } from '../../ui/PageTitle';
import { LiveStages } from './LiveStages';
import { ReviewDraft } from './ReviewDraft';
import { YearForm } from './YearForm';
import { useOfficial } from './useOfficial';
import styles from './Admin.module.css';

/**
 * One official year: on the night, closing its stages and entering its results; before it, the
 * form, kept as a draft until it is published to every group. Once it is over there is no form.
 */
export function AdminYearScreen({ year }: { year: number }) {
  const { t } = useI18n();
  const ask = useAsk();
  const { state, busy, reload, run } = useOfficial();
  // What was changed in the form; null while it shows what the server has.
  const [edited, setEdited] = useState<Form | null>(null);
  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'failed') return <Failed error={state.error} onRetry={() => void reload()} />;

  const { groups, years } = state.official;
  const found = years.find((y) => y.year === year);
  const published = found?.published ?? null;
  const form = edited ?? formOf(year, found, baselineGame(year));
  const unsaved = unsavedIn(form, found);
  const over = !!published && isYearOver(published.stages);

  const save = async () => {
    if (await run(officialApi.saveDraft(year, draftFrom(form, published)), t.admin.draftSaved))
      setEdited(null);
  };
  const withdraw = async () => {
    const text = t.admin.withdrawConfirm(year, groups);
    if (!(await ask({ text, yes: t.admin.withdraw, danger: true }))) return;
    if (await run(officialApi.withdraw(year), t.admin.withdrawn)) navigate({ name: 'admin' });
  };

  return (
    <div className={styles.page}>
      <PageTitle
        title={t.eurovision(year)}
        lead={over ? t.admin.overLead : published ? t.admin.yearLead : t.admin.newYearLead}
        aside={
          <a className="btn btn-quiet" href={routeHash({ name: 'admin' })}>
            {t.admin.back}
          </a>
        }
      />
      <div className={styles.stack}>
        {published && (
          <LiveStages
            year={year}
            groups={groups}
            details={published.details}
            stages={published.stages}
            run={run}
          />
        )}
        {!over && found?.draft && (
          <ReviewDraft
            found={found}
            groups={groups}
            busy={busy}
            unsaved={unsaved}
            onPublish={() => void run(officialApi.publish(year), t.admin.published(year))}
            onDiscard={async () => {
              if (await run(officialApi.discardDraft(year), t.admin.discarded)) setEdited(null);
            }}
          />
        )}
        {!over && (
          <YearForm
            form={form}
            published={published}
            canSave={unsaved && !busy}
            onChange={(change) => setEdited((now) => change(now ?? form))}
            onSave={() => void save()}
          />
        )}
        {published && (
          <Corrections
            groups={groups}
            stages={published.stages}
            onSave={(stage, result) =>
              run(officialApi.setResult(year, stage.stage, result), t.admin.resultSaved)
            }
            onWithdraw={
              published.stages.every((s) => !s.result) ? () => void withdraw() : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
