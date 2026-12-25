import type { Official, OfficialDetails, OfficialStage } from '../../../shared/official';
import { knownResult } from '../../domain/groupYear';
import { planOrder } from '../../domain/plan';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { officialApi, type Result } from '../../net/api';
import { CountryChips } from '../../ui/CountryChips';
import { useGame } from '../../state/context';
import { LockLine } from '../groupYear/LockLine';
import { ResultEntry } from './ResultEntry';
import { SongControl } from './SongControl';
import { useStageName } from './useStageName';
import styles from './Admin.module.css';

interface Props {
  year: number;
  groups: number;
  details: OfficialDetails;
  stages: readonly OfficialStage[];
  run: (change: Promise<Result<Official>>, done: string) => Promise<boolean>;
}

/** The night itself, for every group at once: closing each stage, then entering its result, once. */
export function LiveStages({ year, groups, details, stages, run }: Props) {
  const { t } = useI18n();
  const ask = useAsk();
  const stageName = useStageName();
  const base = useGame(year);
  const close = async (stage: OfficialStage) => {
    const text = t.admin.closeConfirm(stageName(stage.stage), groups);
    if (await ask({ text, yes: t.groupYear.close, danger: true }))
      void run(officialApi.close(year, stage.stage), t.admin.closed);
  };
  return (
    <section className={styles.section} aria-labelledby="live">
      <h2 id="live" className="section-label">
        {t.admin.live}
      </h2>
      {stages.map((stage) => (
        <div
          key={stage.stage}
          className={styles.stage}
          role="group"
          aria-label={stageName(stage.stage)}
        >
          <h3>{stageName(stage.stage)}</h3>
          <LockLine stage={stage} onClose={() => close(stage)} />
          {stage.stage === 'final' && !stage.locked && (
            <SongControl
              year={year}
              order={planOrder({ ...details, finalists: stage.countries })}
            />
          )}
          {stage.result && <p>{t.admin.resultIn}</p>}
          {stage.result && stage.stage !== 'final' && (
            <CountryChips
              countries={stage.countries}
              state={(id) => (stage.result?.includes(id) ? 'on' : 'off')}
            />
          )}
          {stage.locked && !stage.result && (
            <ResultEntry
              stage={stage}
              known={knownResult(stage, base)}
              onSave={(result) =>
                run(officialApi.setResult(year, stage.stage, result), t.admin.resultSaved)
              }
            />
          )}
        </div>
      ))}
    </section>
  );
}
