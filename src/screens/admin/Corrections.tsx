import type { OfficialStage } from '../../../shared/official';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { Danger } from '../../ui/Danger';
import { ResultEntry } from './ResultEntry';
import { useStageName } from './useStageName';
import styles from './Admin.module.css';

interface Props {
  groups: number;
  stages: readonly OfficialStage[];
  onSave: (stage: OfficialStage, result: string[] | null) => Promise<boolean>;
  /** Takes the year back, while that is still possible. */
  onWithdraw?: () => void;
}

/** Everything about a year that changes what groups already see, in one marked place. */
export function Corrections({ groups, stages, onSave, onWithdraw }: Props) {
  const { t } = useI18n();
  const ask = useAsk();
  const stageName = useStageName();
  const entered = stages.filter((s) => s.result);
  if (!entered.length && !onWithdraw) return null;

  const correct = async (stage: OfficialStage, result: string[] | null) => {
    const name = stageName(stage.stage);
    const text = t.admin.correctConfirm(name, groups);
    return (await ask({ text, yes: t.admin.correction(name), danger: true }))
      ? onSave(stage, result)
      : false;
  };

  return (
    <Danger warning={t.admin.dangerWarning}>
      {entered.map((stage) => (
        <div
          key={stage.stage}
          className={styles.stage}
          role="group"
          aria-label={t.admin.correction(stageName(stage.stage))}
        >
          <h3>{stageName(stage.stage)}</h3>
          <ResultEntry stage={stage} known={null} onSave={(result) => correct(stage, result)} />
        </div>
      ))}
      {onWithdraw && (
        <button type="button" className="btn btn-quiet" onClick={onWithdraw}>
          {t.admin.withdraw}
        </button>
      )}
    </Danger>
  );
}
